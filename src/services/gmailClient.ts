import type { EnterpriseEmail } from "../types/workflow";

interface GmailHeader {
  name?: string;
  value?: string;
}

interface GmailMessagePart {
  mimeType?: string;
  body?: {
    data?: string;
    size?: number;
  };
  parts?: GmailMessagePart[];
}

interface GmailMessageResponse {
  id: string;
  threadId?: string;
  internalDate?: string;
  snippet?: string;
  payload?: {
    headers?: GmailHeader[];
    mimeType?: string;
    body?: {
      data?: string;
    };
    parts?: GmailMessagePart[];
  };
}

export class GmailAuthExpiredError extends Error {
  constructor(message = "Gmail session expired. Please sign in with Google again.") {
    super(message);
    this.name = "GmailAuthExpiredError";
  }
}

function decodeBase64Url(encoded: string): string {
  try {
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  } catch {
    return "";
  }
}

function stripHtmlToText(html: string): string {
  try {
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("style, script, head").forEach((el) => el.remove());
    return (doc.body?.textContent ?? "")
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  } catch {
    return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }
}

function extractBodyFromPayload(payload?: GmailMessageResponse["payload"]): string {
  if (!payload) return "";

  const findPart = (
    parts: GmailMessagePart[] | undefined,
    targetMime: string
  ): string | null => {
    if (!parts) return null;
    for (const part of parts) {
      if (part.mimeType === targetMime && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
      if (part.parts) {
        const nested = findPart(part.parts, targetMime);
        if (nested) return nested;
      }
    }
    return null;
  };

  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return decodeBase64Url(payload.body.data).trim();
  }

  const plain = findPart(payload.parts, "text/plain");
  if (plain && plain.trim()) {
    return plain.trim();
  }

  if (payload.mimeType === "text/html" && payload.body?.data) {
    return stripHtmlToText(decodeBase64Url(payload.body.data));
  }

  const html = findPart(payload.parts, "text/html");
  if (html && html.trim()) {
    return stripHtmlToText(html);
  }

  return "";
}

function parseAddressHeader(raw: string): { name: string; email: string } {
  const trimmed = raw.trim();
  const angleMatch = trimmed.match(/^"?([^"<]+?)"?\s*<([^>]+)>$/);
  if (angleMatch) {
    return {
      name: angleMatch[1].trim() || angleMatch[2].trim(),
      email: angleMatch[2].trim(),
    };
  }
  if (trimmed.includes("@")) {
    return {
      name: trimmed.split("@")[0].replace(/[._-]+/g, " "),
      email: trimmed,
    };
  }
  return {
    name: trimmed || "Gmail Sender",
    email: "",
  };
}

function getHeader(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return "";
  const lower = name.toLowerCase();
  const found = headers.find((h) => h.name?.toLowerCase() === lower);
  return found?.value ?? "";
}

export async function fetchRecentGmailInbox(
  accessToken: string,
  maxResults = 12
): Promise<EnterpriseEmail[]> {
  const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(
    "in:inbox"
  )}&maxResults=${maxResults}`;

  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (listRes.status === 401) {
    throw new GmailAuthExpiredError();
  }
  if (!listRes.ok) {
    const errBody = await listRes.json().catch(() => ({}));
    throw new Error(
      errBody?.error?.message || `Gmail list request failed (HTTP ${listRes.status}).`
    );
  }

  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string; threadId?: string }>;
  };
  const messageRefs = listData.messages ?? [];
  if (messageRefs.length === 0) {
    return [];
  }

  const detailed = await Promise.all(
    messageRefs.map(async (ref) => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
          ref.id
        )}?format=full`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (msgRes.status === 401) {
        throw new GmailAuthExpiredError();
      }
      if (!msgRes.ok) {
        return null;
      }
      return (await msgRes.json()) as GmailMessageResponse;
    })
  );

  const parsedEmails: EnterpriseEmail[] = [];

  for (const msg of detailed) {
    if (!msg) continue;
    const headers = msg.payload?.headers;
    const fromRaw = getHeader(headers, "From");
    const toRaw = getHeader(headers, "To");
    const subjectRaw = getHeader(headers, "Subject") || "(No subject)";
    const dateRaw = getHeader(headers, "Date");

    const sender = parseAddressHeader(fromRaw);
    const bodyText =
      extractBodyFromPayload(msg.payload) ||
      (msg.snippet ?? "").trim() ||
      "(Empty email body)";

    let receivedIso = new Date().toISOString();
    if (msg.internalDate && !Number.isNaN(Number(msg.internalDate))) {
      receivedIso = new Date(Number(msg.internalDate)).toISOString();
    } else if (dateRaw) {
      const parsedDate = new Date(dateRaw);
      if (!Number.isNaN(parsedDate.getTime())) {
        receivedIso = parsedDate.toISOString();
      }
    }

    const shortId = `GM-${msg.id.slice(-5).toUpperCase()}`;

    parsedEmails.push({
      id: shortId,
      gmailMessageId: msg.id,
      senderName: sender.name,
      senderEmail: sender.email,
      recipient: toRaw || "me",
      subject: subjectRaw,
      receivedAt: receivedIso,
      body: bodyText.slice(0, 6000),
      source: "Gmail Sync",
      workflow: null,
    });
  }

  return parsedEmails;
}
