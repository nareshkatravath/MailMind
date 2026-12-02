import "dotenv/config";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "2mb" }));

// Allow cross-origin requests from Capacitor Android WebView origins (capacitor://localhost, https://localhost)
app.use("/api", (req: Request, res: Response, next: NextFunction) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface DepartmentDirectoryItem {
  name: string;
  leadName: string;
  leadEmail: string;
  slaHours: number;
  keywords: string;
}

interface AnalyzeEmailPayload {
  subject?: string;
  senderName?: string;
  senderEmail?: string;
  receivedAt?: string;
  body?: string;
  departments?: DepartmentDirectoryItem[];
}

interface DraftReplyPayload {
  email?: {
    senderName?: string;
    senderEmail?: string;
    subject?: string;
    body?: string;
  };
  workflow?: {
    taskTitle?: string;
    department?: string;
    assignee?: string;
    priority?: string;
    deadlineLabel?: string;
    actionItems?: Array<{ text: string }>;
  };
  tone?: string;
}

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.post("/api/analyze-email", async (req: Request, res: Response) => {
  try {
    const payload = (req.body ?? {}) as AnalyzeEmailPayload;
    const subject = typeof payload.subject === "string" ? payload.subject.trim() : "";
    const body = typeof payload.body === "string" ? payload.body.trim() : "";
    const senderName = typeof payload.senderName === "string" ? payload.senderName.trim() : "External Sender";
    const senderEmail = typeof payload.senderEmail === "string" ? payload.senderEmail.trim() : "";
    const receivedAt = typeof payload.receivedAt === "string" ? payload.receivedAt.trim() : new Date().toISOString();
    const departments = Array.isArray(payload.departments) ? payload.departments : [];

    if (!subject && !body) {
      res.status(400).json({ error: "Provide an email subject or body to analyze." });
      return;
    }

    const ai = getGeminiClient();

    const directoryContext =
      departments.length > 0
        ? departments
            .map(
              (d) =>
                `- ${d.name} (Lead: ${d.leadName} <${d.leadEmail}>, SLA: ${d.slaHours}h, Focus: ${d.keywords})`
            )
            .join("\n")
        : `- Engineering
- Finance
- IT Operations
- Legal
- Human Resources
- Procurement
- Customer Success`;

    const todayIso = new Date().toISOString().slice(0, 10);

    const prompt = `Analyze the following incoming enterprise business email and convert it into a structured workflow record.

Reference Date (Today): ${todayIso}

Organization Department Routing Directory:
${directoryContext}

Incoming Email:
From: ${senderName}${senderEmail ? ` <${senderEmail}>` : ""}
Received: ${receivedAt}
Subject: ${subject || "(No subject)"}

Body:
${body}

Extraction Rules:
1. taskTitle: A crisp, imperative workflow task title (6-12 words) stating the primary action required.
2. summary: A concise 1-2 sentence executive summary of the request, issue, or commitment.
3. category: Classify strictly as one of: "Task", "Problem / Incident", "Approval Request", "Deadline Deliverable", or "Information Request".
4. priority: Classify strictly as "Critical", "High", "Medium", or "Low" based on business impact, urgency, outages, compliance risk, or tight deadlines.
5. priorityReason: One clear sentence justifying the assigned priority level.
6. deadline: Extract the explicit or inferred due date in strict YYYY-MM-DD format relative to ${todayIso}. If no deadline is stated or implied, return an empty string "".
7. deadlineLabel: Human-readable deadline label (e.g., "Dec 3, 2026 · 5:00 PM" or "No explicit deadline").
8. department: Select the single best matching department name from the Organization Department Routing Directory above.
9. assignee: If a specific person in the organization is addressed or responsible, name them; otherwise assign the Lead Name for the chosen department from the directory.
10. actionItems: List 2 to 5 concrete, sequential executable subtasks needed to resolve this email.
11. blockersOrRisks: List 0 to 3 concrete risks, dependencies, or escalations mentioned or implied in the email.
12. keyPhrases: Extract 2 to 4 exact short verbatim phrases (3 to 8 words each) copied directly from the email body that drove the priority, deadline, or routing decision.`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction:
          "You are MailMind AI, an Enterprise Email-to-Workflow Automation Engine. Extract precise, factual structured workflow metadata from corporate emails without fabricating dates or names not present in the email or department directory.",
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            taskTitle: { type: Type.STRING },
            summary: { type: Type.STRING },
            category: { type: Type.STRING },
            priority: { type: Type.STRING },
            priorityReason: { type: Type.STRING },
            deadline: { type: Type.STRING },
            deadlineLabel: { type: Type.STRING },
            department: { type: Type.STRING },
            assignee: { type: Type.STRING },
            actionItems: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            blockersOrRisks: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            keyPhrases: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            "taskTitle",
            "summary",
            "category",
            "priority",
            "priorityReason",
            "deadline",
            "deadlineLabel",
            "department",
            "assignee",
            "actionItems",
            "blockersOrRisks",
            "keyPhrases",
          ],
        },
      },
    });

    const rawText = (response.text ?? "").trim();
    if (!rawText) {
      res.status(502).json({ error: "AI returned an empty workflow extraction response." });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({ extraction: parsed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to analyze email.";
    const status =
      message.includes("429") || message.includes("RESOURCE_EXHAUSTED")
        ? 429
        : message.includes("API_KEY") || message.includes("PERMISSION_DENIED")
          ? 403
          : 500;
    console.error("[MailMind API] /api/analyze-email error:", message);
    res.status(status).json({ error: message });
  }
});

app.post("/api/draft-reply", async (req: Request, res: Response) => {
  try {
    const payload = (req.body ?? {}) as DraftReplyPayload;
    const email = payload.email;
    const workflow = payload.workflow;
    const tone = typeof payload.tone === "string" && payload.tone.trim() ? payload.tone.trim() : "Professional and concise";

    if (!email?.body || !workflow?.taskTitle) {
      res.status(400).json({ error: "Both email content and extracted workflow data are required." });
      return;
    }

    const ai = getGeminiClient();

    const prompt = `Write a ready-to-send enterprise acknowledgment email reply on behalf of the receiving operations team.

Tone: ${tone}
Original Sender: ${email.senderName || "Colleague"} <${email.senderEmail || ""}>
Original Subject: ${email.subject || "(No subject)"}
Original Email Body:
${email.body}

Extracted Workflow Details to Confirm:
- Task: ${workflow.taskTitle}
- Assigned Department: ${workflow.department || "Operations"}
- Assigned Owner: ${workflow.assignee || "Assigned Lead"}
- Priority: ${workflow.priority || "Medium"}
- Target Deadline: ${workflow.deadlineLabel || "To be confirmed"}
- Planned Steps: ${(workflow.actionItems ?? []).map((item) => item.text).join("; ")}

Requirements:
- Keep the reply concise (90-140 words), clear, and directly actionable.
- Confirm receipt, assigned department/owner, priority handling, and expected timeline.
- Do not include placeholders like [Insert Name] unless genuinely unknown; sign off as "Operations Workflow Desk".`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction:
          "You draft crisp, realistic corporate email replies confirming workflow intake, ownership, and timelines.",
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            body: { type: Type.STRING },
          },
          required: ["subject", "body"],
        },
      },
    });

    const rawText = (response.text ?? "").trim();
    if (!rawText) {
      res.status(502).json({ error: "AI returned an empty reply draft." });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({ draft: parsed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to draft reply.";
    console.error("[MailMind API] /api/draft-reply error:", message);
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`MailMind AI server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
