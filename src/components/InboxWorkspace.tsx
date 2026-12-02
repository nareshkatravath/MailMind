import { useState, useMemo } from "react";
import type { ReactNode } from "react";
import {
  Search,
  RefreshCw,
  Check,
  Plus,
  Copy,
  Mail,
  AlertTriangle,
  ArrowRight,
  Trash2,
  LogOut,
} from "lucide-react";
import { GoogleSignInButton } from "./GoogleSignInButton";
import type {
  DepartmentRule,
  EnterpriseEmail,
  ExtractedWorkflow,
  GmailAccountInfo,
  Priority,
  WorkflowStatus,
} from "../types/workflow";

interface InboxWorkspaceProps {
  emails: EnterpriseEmail[];
  departments: DepartmentRule[];
  selectedEmailId: string;
  onSelectEmail: (id: string) => void;
  analyzingIds: Record<string, boolean>;
  errorById: Record<string, string>;
  onAnalyzeEmail: (email: EnterpriseEmail) => void;
  onUpdateWorkflow: (emailId: string, updater: (wf: ExtractedWorkflow) => ExtractedWorkflow) => void;
  onDeleteEmail: (emailId: string) => void;
  onDraftReply: (email: EnterpriseEmail, tone: string) => Promise<void>;
  draftingId: string | null;
  onOpenIngest: () => void;
  gmailConnected: boolean;
  gmailUser: GmailAccountInfo | null;
  gmailSyncing: boolean;
  gmailSigningIn: boolean;
  gmailLastSyncedAt: string | null;
  gmailError: string | null;
  pollIntervalSec: number;
  onChangePollInterval: (seconds: number) => void;
  autoExtractGmail: boolean;
  onToggleAutoExtractGmail: (enabled: boolean) => void;
  onConnectGmail: () => void;
  onSyncGmailNow: () => void;
  onDisconnectGmail: () => void;
}

function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function priorityTextClass(priority: Priority): string {
  switch (priority) {
    case "Critical":
      return "text-red-700 font-semibold";
    case "High":
      return "text-amber-700 font-semibold";
    case "Medium":
      return "text-slate-700 font-medium";
    case "Low":
      return "text-slate-500 font-medium";
  }
}

function renderHighlightedBody(body: string, phrases: string[]): ReactNode {
  if (!phrases || phrases.length === 0) {
    return body;
  }

  const validPhrases = phrases
    .map((p) => p.trim())
    .filter((p) => p.length >= 4);

  if (validPhrases.length === 0) return body;

  const escaped = validPhrases.map((p) =>
    p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  );
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const segments = body.split(regex);

  return segments.map((segment, index) => {
    const isMatch = validPhrases.some(
      (phrase) => phrase.toLowerCase() === segment.toLowerCase()
    );
    if (isMatch) {
      return (
        <mark
          key={index}
          className="bg-blue-50 text-blue-950 px-0.5 rounded-xs border-b border-blue-300"
        >
          {segment}
        </mark>
      );
    }
    return <span key={index}>{segment}</span>;
  });
}

export function InboxWorkspace({
  emails,
  departments,
  selectedEmailId,
  onSelectEmail,
  analyzingIds,
  errorById,
  onAnalyzeEmail,
  onUpdateWorkflow,
  onDeleteEmail,
  onDraftReply,
  draftingId,
  onOpenIngest,
  gmailConnected,
  gmailUser,
  gmailSyncing,
  gmailSigningIn,
  gmailLastSyncedAt,
  gmailError,
  pollIntervalSec,
  onChangePollInterval,
  autoExtractGmail,
  onToggleAutoExtractGmail,
  onConnectGmail,
  onSyncGmailNow,
  onDisconnectGmail,
}: InboxWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [queueFilter, setQueueFilter] = useState<"all" | "gmail" | "pending" | "structured">("all");
  const [newStepText, setNewStepText] = useState("");
  const [replyTone, setReplyTone] = useState("Concise Executive");
  const [copiedReply, setCopiedReply] = useState(false);

  const metrics = useMemo(() => {
    const total = emails.length;
    const gmailCount = emails.filter((e) => e.source === "Gmail Sync").length;
    const pending = emails.filter((e) => !e.workflow).length;
    const structured = emails.filter((e) => Boolean(e.workflow)).length;
    const urgent = emails.filter(
      (e) => e.workflow?.priority === "Critical" || e.workflow?.priority === "High"
    ).length;
    return { total, gmailCount, pending, structured, urgent };
  }, [emails]);

  const filteredEmails = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return emails.filter((email) => {
      if (queueFilter === "gmail" && email.source !== "Gmail Sync") return false;
      if (queueFilter === "pending" && email.workflow) return false;
      if (queueFilter === "structured" && !email.workflow) return false;
      if (!q) return true;
      return (
        email.subject.toLowerCase().includes(q) ||
        email.senderName.toLowerCase().includes(q) ||
        email.senderEmail.toLowerCase().includes(q) ||
        email.id.toLowerCase().includes(q) ||
        (email.workflow?.department.toLowerCase().includes(q) ?? false) ||
        (email.workflow?.taskTitle.toLowerCase().includes(q) ?? false)
      );
    });
  }, [emails, queueFilter, searchQuery]);

  const selectedEmail =
    emails.find((e) => e.id === selectedEmailId) || filteredEmails[0] || null;

  const isAnalyzing = selectedEmail ? Boolean(analyzingIds[selectedEmail.id]) : false;
  const extractionError = selectedEmail ? errorById[selectedEmail.id] : undefined;

  const handleAddActionItem = () => {
    if (!selectedEmail?.workflow || !newStepText.trim()) return;
    const text = newStepText.trim();
    onUpdateWorkflow(selectedEmail.id, (wf) => ({
      ...wf,
      actionItems: [
        ...wf.actionItems,
        { id: `${selectedEmail.id}-custom-${Date.now()}`, text, done: false },
      ],
    }));
    setNewStepText("");
  };

  const handleCopyDraft = async () => {
    if (!selectedEmail?.draftReply) return;
    const full = `Subject: ${selectedEmail.draftReply.subject}\n\n${selectedEmail.draftReply.body}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopiedReply(true);
      setTimeout(() => setCopiedReply(false), 1800);
    } catch {
      setCopiedReply(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Top KPI summary bar — single elevation, hairline divided */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border-b border-slate-200 divide-y lg:divide-y-0 divide-x divide-slate-200 shrink-0">
        <div className="px-5 py-3.5">
          <p className="text-xs text-slate-500">Incoming Emails</p>
          <p className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
            {metrics.total}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-xs text-slate-500">Pending AI Analysis</p>
          <p className="text-xl font-semibold text-blue-700 font-mono tabular-nums mt-0.5">
            {metrics.pending}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-xs text-slate-500">Structured Workflows</p>
          <p className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
            {metrics.structured}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-xs text-slate-500">Critical &amp; High Priority</p>
          <p className="text-xl font-semibold text-red-700 font-mono tabular-nums mt-0.5">
            {metrics.urgent}
          </p>
        </div>
      </div>

      {/* Live Gmail Auto-Detection Bar */}
      <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 shrink-0">
        {!gmailConnected ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900">
                Gmail Automatic Email Detection
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Sign in with your Google account to continuously monitor incoming Gmail messages and convert them into structured workflows automatically.
              </p>
            </div>
            <GoogleSignInButton
              onClick={onConnectGmail}
              disabled={gmailSigningIn}
              label={gmailSigningIn ? "Connecting Gmail..." : "Sign in with Google"}
            />
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 min-w-0">
              <span className="font-semibold text-emerald-700">Gmail Connected</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-800 truncate max-w-[240px]">
                {gmailUser?.email || "Authenticated Mailbox"}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-500">
                {gmailSyncing
                  ? "Checking inbox..."
                  : gmailLastSyncedAt
                    ? `Checked ${new Date(gmailLastSyncedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}`
                    : "Ready to sync"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={autoExtractGmail}
                  onChange={(e) => onToggleAutoExtractGmail(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700"
                />
                <span>Auto-extract new emails</span>
              </label>

              <select
                aria-label="Gmail auto-detection interval"
                value={String(pollIntervalSec)}
                onChange={(e) => onChangePollInterval(Number(e.target.value))}
                className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
              >
                <option value="30">Auto-detect: 30s</option>
                <option value="60">Auto-detect: 60s</option>
                <option value="0">Auto-detect: Manual</option>
              </select>

              <button
                type="button"
                onClick={onSyncGmailNow}
                disabled={gmailSyncing}
                className="inline-flex items-center gap-1.5 px-3 h-8 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${gmailSyncing ? "animate-spin" : ""}`} />
                Sync Now
              </button>

              <button
                type="button"
                onClick={onDisconnectGmail}
                className="inline-flex items-center gap-1 px-2.5 h-8 text-xs font-medium text-slate-500 hover:text-red-700 rounded-md transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Disconnect
              </button>
            </div>
          </div>
        )}

        {gmailError && (
          <div className="mt-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex items-center justify-between gap-3">
            <span>{gmailError}</span>
            {!gmailConnected && (
              <button
                type="button"
                onClick={onConnectGmail}
                className="text-xs font-semibold text-red-800 hover:underline whitespace-nowrap shrink-0"
              >
                Sign in again
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main split workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12">
        {/* Left pane: Inbound email queue */}
        <section
          aria-label="Incoming email queue"
          className="xl:col-span-4 border-b xl:border-b-0 xl:border-r border-slate-200 bg-white flex flex-col min-h-[340px] xl:min-h-0"
        >
          {/* Queue search + filter tabs */}
          <div className="p-4 border-b border-slate-200 space-y-3 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sender, subject, or department..."
                className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: "all", label: `All (${metrics.total})` },
                  ...(gmailConnected || metrics.gmailCount > 0
                    ? [{ id: "gmail" as const, label: `Gmail (${metrics.gmailCount})` }]
                    : []),
                  { id: "pending", label: `Pending (${metrics.pending})` },
                  { id: "structured", label: `Extracted (${metrics.structured})` },
                ] as Array<{ id: "all" | "gmail" | "pending" | "structured"; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQueueFilter(tab.id)}
                  className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    queueFilter === tab.id
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable list */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
            {filteredEmails.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No matching emails
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Adjust your filter or ingest a new incoming email to analyze.
                </p>
                <button
                  type="button"
                  onClick={onOpenIngest}
                  className="mt-4 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                >
                  Ingest Email
                </button>
              </div>
            ) : (
              filteredEmails.map((email) => {
                const active = selectedEmail?.id === email.id;
                const busy = Boolean(analyzingIds[email.id]);
                return (
                  <button
                    key={email.id}
                    type="button"
                    onClick={() => onSelectEmail(email.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors block ${
                      active ? "bg-slate-50" : "bg-white hover:bg-slate-50/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-800 truncate">
                        {email.senderName}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums shrink-0">
                        {formatShortTime(email.receivedAt)}
                      </span>
                    </div>

                    <p
                      className={`text-[13.5px] leading-snug mt-1 line-clamp-2 ${
                        active ? "font-semibold text-blue-900" : "font-medium text-slate-900"
                      }`}
                    >
                      {email.subject}
                    </p>

                    <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
                      <span className="font-mono text-[11px] text-slate-400">
                        {email.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      {busy ? (
                        <span className="text-blue-700 font-medium">
                          Analyzing with AI...
                        </span>
                      ) : email.workflow ? (
                        <>
                          <span className={priorityTextClass(email.workflow.priority)}>
                            {email.workflow.priority}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{email.workflow.department}</span>
                          {email.workflow.deadline && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                Due {email.workflow.deadline}
                              </span>
                            </>
                          )}
                        </>
                      ) : (
                        <span className="text-blue-700 font-medium">
                          Awaiting extraction
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right pane: Unstructured email + AI structured workflow output */}
        <section
          aria-label="Email and workflow inspector"
          className="xl:col-span-8 bg-[#F8FAFC] overflow-y-auto"
        >
          {!selectedEmail ? (
            <div className="h-full flex flex-col items-center justify-center p-10 text-center">
              <Mail className="w-8 h-8 text-slate-300 mb-3" />
              <h3 className="text-base font-semibold text-slate-900">
                Select an email to inspect
              </h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md">
                Choose any incoming message from the queue or paste a new business email to convert it into structured workflow tasks.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {/* Unstructured source email panel */}
              <div className="bg-white px-6 py-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono text-slate-600">{selectedEmail.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedEmail.source}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatShortTime(selectedEmail.receivedAt)}
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900 mt-1.5 leading-snug">
                      {selectedEmail.subject}
                    </h2>
                    <div className="mt-1.5 text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        From: <strong className="font-medium text-slate-900">{selectedEmail.senderName}</strong>{" "}
                        <span className="font-mono text-slate-500">&lt;{selectedEmail.senderEmail}&gt;</span>
                      </span>
                      <span aria-hidden="true" className="text-slate-300">|</span>
                      <span>
                        To: <span className="font-mono text-slate-500">{selectedEmail.recipient}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => onAnalyzeEmail(selectedEmail)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isAnalyzing ? "animate-spin" : ""}`}
                      />
                      {selectedEmail.workflow ? "Re-analyze Email" : "Extract Workflow"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEmail(selectedEmail.id)}
                      aria-label="Remove email from queue"
                      title="Remove email"
                      className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Email message content */}
                <div className="mt-4 pt-4 border-t border-slate-100 text-[14px] leading-relaxed text-slate-700 whitespace-pre-wrap max-w-3xl">
                  {renderHighlightedBody(
                    selectedEmail.body,
                    selectedEmail.workflow?.keyPhrases ?? []
                  )}
                </div>

                {selectedEmail.workflow && selectedEmail.workflow.keyPhrases.length > 0 && (
                  <p className="mt-3 text-xs text-slate-500">
                    Highlighted phrases indicate signals detected by MailMind AI for priority, deadline, and routing extraction.
                  </p>
                )}
              </div>

              {/* Structured workflow extraction output */}
              <div className="px-6 py-6">
                {extractionError && (
                  <div className="mb-5 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start justify-between gap-4">
                    <div className="flex items-start gap-2.5 text-sm text-red-800">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-xs">AI Extraction Error</p>
                        <p className="text-xs mt-0.5 text-red-700">{extractionError}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAnalyzeEmail(selectedEmail)}
                      className="px-3 py-1.5 text-xs font-medium text-red-800 bg-white border border-red-200 hover:bg-red-50 rounded-md shrink-0 whitespace-nowrap"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {isAnalyzing ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                    <div className="flex items-center justify-between">
                      <div className="h-5 w-64 bg-slate-200 rounded animate-pulse" />
                      <div className="h-4 w-28 bg-slate-100 rounded animate-pulse" />
                    </div>
                    <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
                    <div className="h-4 w-5/6 bg-slate-100 rounded animate-pulse" />
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-3 border-t border-slate-100">
                      {[1, 2, 3, 4].map((n) => (
                        <div key={n} className="space-y-2">
                          <div className="h-3 w-16 bg-slate-100 rounded animate-pulse" />
                          <div className="h-8 w-full bg-slate-200 rounded animate-pulse" />
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2 pt-3 border-t border-slate-100">
                      <div className="h-4 w-3/4 bg-slate-100 rounded animate-pulse" />
                      <div className="h-4 w-2/3 bg-slate-100 rounded animate-pulse" />
                    </div>
                  </div>
                ) : !selectedEmail.workflow ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
                    <h3 className="text-base font-semibold text-slate-900">
                      Ready to Convert into a Structured Workflow
                    </h3>
                    <p className="text-sm text-slate-500 mt-1.5 max-w-lg mx-auto">
                      MailMind AI will inspect this email to identify the actionable task, deadline, priority level, responsible department, owner, and step-by-step execution checklist.
                    </p>
                    <button
                      type="button"
                      onClick={() => onAnalyzeEmail(selectedEmail)}
                      className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Extract Workflow with AI
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    {/* Workflow header */}
                    <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-900">
                          Structured Workflow Output
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{selectedEmail.workflow.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Extracted {formatShortTime(selectedEmail.workflow.extractedAt)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateWorkflow(selectedEmail.id, (wf) => ({
                            ...wf,
                            approved: !wf.approved,
                            status: !wf.approved && wf.status === "Pending Triage" ? "In Progress" : wf.status,
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                          selectedEmail.workflow.approved
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-slate-900 text-white hover:bg-slate-800"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {selectedEmail.workflow.approved
                          ? "Synced to Workflow Board"
                          : "Approve & Sync to Board"}
                      </button>
                    </div>

                    {/* Editable Title & Executive Summary */}
                    <div className="px-6 py-5 border-b border-slate-200 space-y-3">
                      <div>
                        <label
                          htmlFor="workflow-task-title"
                          className="block text-xs font-medium text-slate-500 mb-1"
                        >
                          Actionable Task Title
                        </label>
                        <input
                          id="workflow-task-title"
                          type="text"
                          value={selectedEmail.workflow.taskTitle}
                          onChange={(e) =>
                            onUpdateWorkflow(selectedEmail.id, (wf) => ({
                              ...wf,
                              taskTitle: e.target.value,
                            }))
                          }
                          className="w-full text-base font-semibold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-blue-600 focus:bg-white rounded-md px-2 py-1 -mx-2 transition-colors"
                        />
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {selectedEmail.workflow.summary}
                      </p>
                    </div>

                    {/* 4-column structured fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200">
                      <div className="p-4">
                        <label
                          htmlFor="wf-priority"
                          className="block text-xs text-slate-500 mb-1.5"
                        >
                          Priority Level
                        </label>
                        <select
                          id="wf-priority"
                          value={selectedEmail.workflow.priority}
                          onChange={(e) =>
                            onUpdateWorkflow(selectedEmail.id, (wf) => ({
                              ...wf,
                              priority: e.target.value as Priority,
                            }))
                          }
                          className={`w-full h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-md ${priorityTextClass(
                            selectedEmail.workflow.priority
                          )}`}
                        >
                          <option value="Critical">Critical</option>
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                      </div>

                      <div className="p-4">
                        <label
                          htmlFor="wf-deadline"
                          className="block text-xs text-slate-500 mb-1.5"
                        >
                          Target Deadline
                        </label>
                        <input
                          id="wf-deadline"
                          type="date"
                          value={selectedEmail.workflow.deadline}
                          onChange={(e) =>
                            onUpdateWorkflow(selectedEmail.id, (wf) => ({
                              ...wf,
                              deadline: e.target.value,
                              deadlineLabel: e.target.value || "No explicit deadline",
                            }))
                          }
                          className="w-full h-9 px-2.5 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md text-slate-900"
                        />
                        <p className="text-[11px] text-slate-500 mt-1 truncate">
                          {selectedEmail.workflow.deadlineLabel}
                        </p>
                      </div>

                      <div className="p-4">
                        <label
                          htmlFor="wf-department"
                          className="block text-xs text-slate-500 mb-1.5"
                        >
                          Responsible Department
                        </label>
                        <select
                          id="wf-department"
                          value={selectedEmail.workflow.department}
                          onChange={(e) => {
                            const nextDept = e.target.value;
                            const rule = departments.find((d) => d.name === nextDept);
                            onUpdateWorkflow(selectedEmail.id, (wf) => ({
                              ...wf,
                              department: nextDept,
                              assignee: rule ? rule.leadName : wf.assignee,
                            }));
                          }}
                          className="w-full h-9 px-2.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-md text-slate-900"
                        >
                          {departments.map((d) => (
                            <option key={d.id} value={d.name}>
                              {d.name}
                            </option>
                          ))}
                          {!departments.some(
                            (d) => d.name === selectedEmail.workflow?.department
                          ) && (
                            <option value={selectedEmail.workflow.department}>
                              {selectedEmail.workflow.department}
                            </option>
                          )}
                        </select>
                      </div>

                      <div className="p-4">
                        <label
                          htmlFor="wf-status"
                          className="block text-xs text-slate-500 mb-1.5"
                        >
                          Owner &amp; Status
                        </label>
                        <select
                          id="wf-status"
                          value={selectedEmail.workflow.status}
                          onChange={(e) =>
                            onUpdateWorkflow(selectedEmail.id, (wf) => ({
                              ...wf,
                              status: e.target.value as WorkflowStatus,
                            }))
                          }
                          className="w-full h-9 px-2.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-md text-slate-900"
                        >
                          <option value="Pending Triage">Pending Triage</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Blocked">Blocked</option>
                          <option value="Completed">Completed</option>
                        </select>
                        <p className="text-[11px] text-slate-500 mt-1 truncate">
                          Owner: {selectedEmail.workflow.assignee}
                        </p>
                      </div>
                    </div>

                    {/* Priority rationale & risks */}
                    <div className="px-6 py-4 border-b border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <h4 className="text-xs font-semibold text-slate-900">
                          Priority Rationale
                        </h4>
                        <p className="text-xs text-slate-600 leading-relaxed mt-1.5">
                          {selectedEmail.workflow.priorityReason || "Evaluated based on email content and urgency cues."}
                        </p>
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold text-slate-900">
                          Risks &amp; Dependencies
                        </h4>
                        {selectedEmail.workflow.blockersOrRisks.length > 0 ? (
                          <ul className="mt-1.5 space-y-1 text-xs text-slate-600 list-disc pl-4">
                            {selectedEmail.workflow.blockersOrRisks.map((risk, idx) => (
                              <li key={idx}>{risk}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-slate-500 mt-1.5">
                            No critical blockers or escalation risks identified.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Action items checklist */}
                    <div className="px-6 py-5 border-b border-slate-200">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-xs font-semibold text-slate-900">
                          Extracted Action Checklist
                        </h4>
                        <span className="font-mono text-xs tabular-nums text-slate-500">
                          {selectedEmail.workflow.actionItems.filter((i) => i.done).length} /{" "}
                          {selectedEmail.workflow.actionItems.length} completed
                        </span>
                      </div>

                      <div className="space-y-2">
                        {selectedEmail.workflow.actionItems.map((item) => (
                          <label
                            key={item.id}
                            className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer py-1"
                          >
                            <input
                              type="checkbox"
                              checked={item.done}
                              onChange={() =>
                                onUpdateWorkflow(selectedEmail.id, (wf) => ({
                                  ...wf,
                                  actionItems: wf.actionItems.map((a) =>
                                    a.id === item.id ? { ...a, done: !a.done } : a
                                  ),
                                }))
                              }
                              className="mt-1 rounded border-slate-300 text-blue-700"
                            />
                            <span className={item.done ? "line-through text-slate-400" : ""}>
                              {item.text}
                            </span>
                          </label>
                        ))}
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <input
                          type="text"
                          value={newStepText}
                          onChange={(e) => setNewStepText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddActionItem();
                            }
                          }}
                          placeholder="Add an additional workflow step..."
                          className="flex-1 h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400"
                        />
                        <button
                          type="button"
                          onClick={handleAddActionItem}
                          className="inline-flex items-center gap-1 px-3 h-9 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Step
                        </button>
                      </div>
                    </div>

                    {/* Automated Acknowledgment Reply Composer */}
                    <div className="px-6 py-5 bg-slate-50/70">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h4 className="text-xs font-semibold text-slate-900">
                            Acknowledgment Reply Draft
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Generate a tailored response confirming task ownership, priority, and target timeline.
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            aria-label="Reply tone"
                            value={replyTone}
                            onChange={(e) => setReplyTone(e.target.value)}
                            className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
                          >
                            <option value="Concise Executive">Concise Executive</option>
                            <option value="Urgent Incident Response">Urgent Incident Response</option>
                            <option value="Client Reassurance">Client Reassurance</option>
                          </select>
                          <button
                            type="button"
                            disabled={draftingId === selectedEmail.id}
                            onClick={() => onDraftReply(selectedEmail, replyTone)}
                            className="px-3.5 h-9 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                          >
                            {draftingId === selectedEmail.id
                              ? "Drafting..."
                              : selectedEmail.draftReply
                                ? "Regenerate Reply"
                                : "Generate Reply"}
                          </button>
                        </div>
                      </div>

                      {selectedEmail.draftReply && (
                        <div className="mt-4 bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-100">
                            <p className="text-xs font-medium text-slate-900 truncate">
                              Subject: {selectedEmail.draftReply.subject}
                            </p>
                            <button
                              type="button"
                              onClick={handleCopyDraft}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
                            >
                              {copiedReply ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copy Draft
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
                            {selectedEmail.draftReply.body}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
