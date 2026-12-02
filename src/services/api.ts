import type {
  DepartmentRule,
  DraftReply,
  EnterpriseEmail,
  ExtractedWorkflow,
  Priority,
  RequestCategory,
} from "../types/workflow";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

const VALID_PRIORITIES: Priority[] = ["Critical", "High", "Medium", "Low"];
const VALID_CATEGORIES: RequestCategory[] = [
  "Task",
  "Problem / Incident",
  "Approval Request",
  "Deadline Deliverable",
  "Information Request",
];

function normalizePriority(value: unknown): Priority {
  if (typeof value === "string") {
    const match = VALID_PRIORITIES.find(
      (p) => p.toLowerCase() === value.trim().toLowerCase()
    );
    if (match) return match;
  }
  return "Medium";
}

function normalizeCategory(value: unknown): RequestCategory {
  if (typeof value === "string") {
    const match = VALID_CATEGORIES.find(
      (c) => c.toLowerCase() === value.trim().toLowerCase()
    );
    if (match) return match;
  }
  return "Task";
}

export async function analyzeEmailWithAI(
  email: EnterpriseEmail,
  departments: DepartmentRule[]
): Promise<ExtractedWorkflow> {
  const response = await fetch(apiUrl("/api/analyze-email"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      subject: email.subject,
      senderName: email.senderName,
      senderEmail: email.senderEmail,
      receivedAt: email.receivedAt,
      body: email.body,
      departments: departments.map((d) => ({
        name: d.name,
        leadName: d.leadName,
        leadEmail: d.leadEmail,
        slaHours: d.slaHours,
        keywords: d.keywords,
      })),
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      data?.error || `Email analysis failed with HTTP ${response.status}.`
    );
  }

  const raw = data.extraction;
  if (!raw || typeof raw !== "object") {
    throw new Error("Unexpected response format from AI extraction service.");
  }

  const actionItems = Array.isArray(raw.actionItems)
    ? raw.actionItems
        .filter((item: unknown): item is string => typeof item === "string" && item.trim().length > 0)
        .map((text: string, idx: number) => ({
          id: `${email.id}-step-${Date.now()}-${idx}`,
          text: text.trim(),
          done: false,
        }))
    : [];

  return {
    taskTitle: typeof raw.taskTitle === "string" && raw.taskTitle.trim() ? raw.taskTitle.trim() : email.subject,
    summary: typeof raw.summary === "string" ? raw.summary.trim() : "",
    category: normalizeCategory(raw.category),
    priority: normalizePriority(raw.priority),
    priorityReason: typeof raw.priorityReason === "string" ? raw.priorityReason.trim() : "",
    deadline: typeof raw.deadline === "string" ? raw.deadline.trim() : "",
    deadlineLabel:
      typeof raw.deadlineLabel === "string" && raw.deadlineLabel.trim()
        ? raw.deadlineLabel.trim()
        : "No explicit deadline",
    department:
      typeof raw.department === "string" && raw.department.trim()
        ? raw.department.trim()
        : departments[0]?.name || "Operations",
    assignee:
      typeof raw.assignee === "string" && raw.assignee.trim()
        ? raw.assignee.trim()
        : departments[0]?.leadName || "Unassigned",
    actionItems,
    blockersOrRisks: Array.isArray(raw.blockersOrRisks)
      ? raw.blockersOrRisks.filter(
          (item: unknown): item is string => typeof item === "string" && item.trim().length > 0
        )
      : [],
    keyPhrases: Array.isArray(raw.keyPhrases)
      ? raw.keyPhrases.filter(
          (item: unknown): item is string => typeof item === "string" && item.trim().length > 0
        )
      : [],
    extractedAt: new Date().toISOString(),
    status: "Pending Triage",
    approved: false,
  };
}

export async function generateDraftReplyWithAI(
  email: EnterpriseEmail,
  workflow: ExtractedWorkflow,
  tone: string
): Promise<DraftReply> {
  const response = await fetch(apiUrl("/api/draft-reply"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: {
        senderName: email.senderName,
        senderEmail: email.senderEmail,
        subject: email.subject,
        body: email.body,
      },
      workflow: {
        taskTitle: workflow.taskTitle,
        department: workflow.department,
        assignee: workflow.assignee,
        priority: workflow.priority,
        deadlineLabel: workflow.deadlineLabel,
        actionItems: workflow.actionItems,
      },
      tone,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Draft generation failed with HTTP ${response.status}.`);
  }

  return {
    subject: data.draft?.subject || `Re: ${email.subject}`,
    body: data.draft?.body || "",
    tone,
  };
}
