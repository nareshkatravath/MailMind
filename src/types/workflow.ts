export type Priority = "Critical" | "High" | "Medium" | "Low";

export type WorkflowStatus =
  | "Pending Triage"
  | "In Progress"
  | "Blocked"
  | "Completed";

export type RequestCategory =
  | "Task"
  | "Problem / Incident"
  | "Approval Request"
  | "Deadline Deliverable"
  | "Information Request";

export interface ActionItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ExtractedWorkflow {
  taskTitle: string;
  summary: string;
  category: RequestCategory;
  priority: Priority;
  priorityReason: string;
  deadline: string;
  deadlineLabel: string;
  department: string;
  assignee: string;
  actionItems: ActionItem[];
  blockersOrRisks: string[];
  keyPhrases: string[];
  extractedAt: string;
  status: WorkflowStatus;
  approved: boolean;
}

export interface DraftReply {
  subject: string;
  body: string;
  tone: string;
}

export interface EnterpriseEmail {
  id: string;
  gmailMessageId?: string;
  senderName: string;
  senderEmail: string;
  recipient: string;
  subject: string;
  receivedAt: string;
  body: string;
  source: "Inbound Queue" | "Manual Paste" | "EML Upload" | "Gmail Sync";
  workflow: ExtractedWorkflow | null;
  draftReply?: DraftReply;
}

export interface DepartmentRule {
  id: string;
  name: string;
  leadName: string;
  leadEmail: string;
  slaHours: number;
  keywords: string;
}

export interface GmailAccountInfo {
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export type ActiveSection = "inbox" | "workflows" | "departments";
