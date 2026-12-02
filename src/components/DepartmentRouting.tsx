import { useState } from "react";
import type { FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { DepartmentRule, EnterpriseEmail } from "../types/workflow";

interface DepartmentRoutingProps {
  departments: DepartmentRule[];
  emails: EnterpriseEmail[];
  onAddDepartment: (rule: DepartmentRule) => void;
  onUpdateDepartment: (id: string, patch: Partial<DepartmentRule>) => void;
  onDeleteDepartment: (id: string) => void;
}

export function DepartmentRouting({
  departments,
  emails,
  onAddDepartment,
  onUpdateDepartment,
  onDeleteDepartment,
}: DepartmentRoutingProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [slaHours, setSlaHours] = useState("24");
  const [keywords, setKeywords] = useState("");

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !leadName.trim()) return;
    onAddDepartment({
      id: `dept-${Date.now()}`,
      name: name.trim(),
      leadName: leadName.trim(),
      leadEmail: leadEmail.trim() || "lead@northstar-ops.com",
      slaHours: Math.max(1, Number(slaHours) || 24),
      keywords: keywords.trim() || "general requests, workflow triage",
    });
    setName("");
    setLeadName("");
    setLeadEmail("");
    setSlaHours("24");
    setKeywords("");
    setShowAddForm(false);
  };

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Department Routing Directory
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            MailMind AI uses this live organizational directory and keyword scope when classifying incoming emails and assigning responsible department leads.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          {showAddForm ? "Close Form" : "Add Department"}
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            New Department Routing Rule
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Department Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Security & Risk"
                className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Department Lead
              </label>
              <input
                type="text"
                required
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                placeholder="e.g. Aria Sharma"
                className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Lead Email
              </label>
              <input
                type="email"
                value={leadEmail}
                onChange={(e) => setLeadEmail(e.target.value)}
                placeholder="a.sharma@company.com"
                className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target SLA (Hours)
              </label>
              <input
                type="number"
                min={1}
                max={720}
                value={slaHours}
                onChange={(e) => setSlaHours(e.target.value)}
                className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Routing Focus &amp; Email Topics
            </label>
            <input
              type="text"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="e.g. vulnerability reports, penetration test, SOC 2, phishing alerts"
              className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              Save Department Rule
            </button>
          </div>
        </form>
      )}

      {/* High-density department routing table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <th className="py-3 px-4 w-44">Department</th>
              <th className="py-3 px-4 w-56">Assigned Lead</th>
              <th className="py-3 px-4">AI Classification Focus</th>
              <th className="py-3 px-4 w-24 text-right">SLA</th>
              <th className="py-3 px-4 w-28 text-right">Routed Tasks</th>
              <th className="py-3 px-4 w-28 text-right">High / Crit</th>
              <th className="py-3 px-4 w-16 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {departments.map((dept) => {
              const routed = emails.filter(
                (e) => e.workflow?.department.toLowerCase() === dept.name.toLowerCase()
              );
              const urgentCount = routed.filter(
                (e) =>
                  e.workflow?.priority === "Critical" ||
                  e.workflow?.priority === "High"
              ).length;

              return (
                <tr key={dept.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4 font-semibold text-slate-900">
                    {dept.name}
                  </td>
                  <td className="py-3.5 px-4">
                    <input
                      type="text"
                      aria-label={`Lead name for ${dept.name}`}
                      value={dept.leadName}
                      onChange={(e) =>
                        onUpdateDepartment(dept.id, { leadName: e.target.value })
                      }
                      className="w-full text-xs font-medium text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-blue-600 focus:bg-white rounded px-1.5 py-1 -mx-1.5"
                    />
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {dept.leadEmail}
                    </p>
                  </td>
                  <td className="py-3.5 px-4">
                    <input
                      type="text"
                      aria-label={`Keywords for ${dept.name}`}
                      value={dept.keywords}
                      onChange={(e) =>
                        onUpdateDepartment(dept.id, { keywords: e.target.value })
                      }
                      className="w-full text-xs text-slate-600 bg-transparent border border-transparent hover:border-slate-200 focus:border-blue-600 focus:bg-white rounded px-1.5 py-1 -mx-1.5"
                    />
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                    {dept.slaHours}h
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums font-medium text-slate-900">
                    {routed.length}
                  </td>
                  <td
                    className={`py-3.5 px-4 text-right font-mono text-xs tabular-nums font-semibold ${
                      urgentCount > 0 ? "text-red-700" : "text-slate-400"
                    }`}
                  >
                    {urgentCount}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      disabled={departments.length <= 1}
                      onClick={() => onDeleteDepartment(dept.id)}
                      aria-label={`Remove ${dept.name}`}
                      className="p-1.5 text-slate-400 hover:text-red-700 disabled:opacity-30 rounded-md"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
