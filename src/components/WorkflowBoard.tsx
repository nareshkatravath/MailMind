import { useState, useMemo } from "react";
import { Search, Download, ArrowUpRight } from "lucide-react";
import type {
  DepartmentRule,
  EnterpriseEmail,
  ExtractedWorkflow,
  Priority,
  WorkflowStatus,
} from "../types/workflow";

interface WorkflowBoardProps {
  emails: EnterpriseEmail[];
  departments: DepartmentRule[];
  onUpdateWorkflow: (emailId: string, updater: (wf: ExtractedWorkflow) => ExtractedWorkflow) => void;
  onInspectEmail: (emailId: string) => void;
}

const STATUS_LIST: WorkflowStatus[] = [
  "Pending Triage",
  "In Progress",
  "Blocked",
  "Completed",
];

function priorityClass(priority: Priority): string {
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

function statusClass(status: WorkflowStatus): string {
  switch (status) {
    case "Completed":
      return "text-emerald-700 font-medium";
    case "Blocked":
      return "text-red-700 font-medium";
    case "In Progress":
      return "text-blue-700 font-medium";
    case "Pending Triage":
      return "text-slate-600 font-medium";
  }
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function WorkflowBoard({
  emails,
  departments,
  onUpdateWorkflow,
  onInspectEmail,
}: WorkflowBoardProps) {
  const [viewMode, setViewMode] = useState<"table" | "board">("table");
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const structuredEmails = useMemo(
    () => emails.filter((e): e is EnterpriseEmail & { workflow: ExtractedWorkflow } => Boolean(e.workflow)),
    [emails]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return structuredEmails.filter((item) => {
      const wf = item.workflow;
      if (departmentFilter !== "all" && wf.department !== departmentFilter) return false;
      if (priorityFilter !== "all" && wf.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        wf.taskTitle.toLowerCase().includes(q) ||
        wf.department.toLowerCase().includes(q) ||
        wf.assignee.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.senderName.toLowerCase().includes(q)
      );
    });
  }, [structuredEmails, search, departmentFilter, priorityFilter]);

  const handleExportCsv = () => {
    const headers = [
      "Email ID",
      "Task Title",
      "Category",
      "Priority",
      "Status",
      "Department",
      "Owner",
      "Deadline",
      "Sender",
      "Progress",
    ];
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = filtered.map((item) => {
      const wf = item.workflow;
      const doneCount = wf.actionItems.filter((a) => a.done).length;
      return [
        item.id,
        wf.taskTitle,
        wf.category,
        wf.priority,
        wf.status,
        wf.department,
        wf.assignee,
        wf.deadline || wf.deadlineLabel,
        `${item.senderName} <${item.senderEmail}>`,
        `${doneCount}/${wf.actionItems.length}`,
      ]
        .map(escapeCell)
        .join(",");
    });
    triggerDownload(
      `mailmind-workflows-${new Date().toISOString().slice(0, 10)}.csv`,
      [headers.join(","), ...rows].join("\n"),
      "text/csv;charset=utf-8"
    );
  };

  const handleExportJson = () => {
    const payload = filtered.map((item) => ({
      emailId: item.id,
      subject: item.subject,
      sender: `${item.senderName} <${item.senderEmail}>`,
      receivedAt: item.receivedAt,
      workflow: item.workflow,
    }));
    triggerDownload(
      `mailmind-workflows-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2),
      "application/json"
    );
  };

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks, owners, or IDs..."
              className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <select
            aria-label="Filter by department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="all">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === "table"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Table Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === "board"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Status Columns
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h3 className="text-base font-semibold text-slate-900">
            No structured workflows match your filter
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            Extract incoming emails in the Inbox view or clear active filters to view workflow tasks.
          </p>
        </div>
      ) : viewMode === "table" ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[880px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4 w-24">ID</th>
                <th className="py-3 px-4">Extracted Task</th>
                <th className="py-3 px-4 w-32">Department</th>
                <th className="py-3 px-4 w-36">Owner</th>
                <th className="py-3 px-4 w-24">Priority</th>
                <th className="py-3 px-4 w-32">Deadline</th>
                <th className="py-3 px-4 w-24 text-right">Steps</th>
                <th className="py-3 px-4 w-40">Status</th>
                <th className="py-3 px-4 w-20 text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filtered.map((item) => {
                const wf = item.workflow;
                const doneCount = wf.actionItems.filter((a) => a.done).length;
                return (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                      {item.id}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 leading-snug">
                        {wf.taskTitle}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {wf.category} · From {item.senderName}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700">
                      {wf.department}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {wf.assignee}
                    </td>
                    <td className={`py-3 px-4 text-xs ${priorityClass(wf.priority)}`}>
                      {wf.priority}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700">
                      {wf.deadline || "Unspecified"}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-slate-600">
                      {doneCount}/{wf.actionItems.length}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        aria-label={`Status for ${wf.taskTitle}`}
                        value={wf.status}
                        onChange={(e) =>
                          onUpdateWorkflow(item.id, (prev) => ({
                            ...prev,
                            status: e.target.value as WorkflowStatus,
                          }))
                        }
                        className={`h-8 px-2 text-xs bg-white border border-slate-200 rounded-md ${statusClass(
                          wf.status
                        )}`}
                      >
                        {STATUS_LIST.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectEmail(item.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
                      >
                        Open
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {STATUS_LIST.map((columnStatus) => {
            const items = filtered.filter((e) => e.workflow.status === columnStatus);
            return (
              <div
                key={columnStatus}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-900">
                    {columnStatus}
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    {items.length}
                  </span>
                </div>
                <div className="divide-y divide-slate-200">
                  {items.length === 0 ? (
                    <p className="p-5 text-xs text-slate-400 text-center">
                      No tasks in {columnStatus}
                    </p>
                  ) : (
                    items.map((item) => {
                      const wf = item.workflow;
                      const doneCount = wf.actionItems.filter((a) => a.done).length;
                      return (
                        <div key={item.id} className="p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                            <span className="font-mono text-[11px]">{item.id}</span>
                            <span className={priorityClass(wf.priority)}>
                              {wf.priority}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectEmail(item.id)}
                            className="text-left text-sm font-semibold text-slate-900 hover:text-blue-700 leading-snug block"
                          >
                            {wf.taskTitle}
                          </button>
                          <p className="text-xs text-slate-500">
                            {wf.department} · {wf.assignee}
                          </p>
                          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                            <span className="font-mono tabular-nums">
                              {wf.deadline ? `Due ${wf.deadline}` : "No deadline"}
                            </span>
                            <span className="font-mono tabular-nums">
                              {doneCount}/{wf.actionItems.length} steps
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
