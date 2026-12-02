import { useState } from "react";
import {
  Inbox,
  KanbanSquare,
  Building2,
  X,
} from "lucide-react";
import type { ActiveSection, GmailAccountInfo } from "../types/workflow";

interface SidebarProps {
  activeSection: ActiveSection;
  onSelectSection: (section: ActiveSection) => void;
  pendingCount: number;
  workflowCount: number;
  departmentCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  gmailUser: GmailAccountInfo | null;
  gmailConnected: boolean;
}

export function Sidebar({
  activeSection,
  onSelectSection,
  pendingCount,
  workflowCount,
  departmentCount,
  mobileOpen,
  onCloseMobile,
  gmailUser,
  gmailConnected,
}: SidebarProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const navItems: Array<{
    id: ActiveSection;
    label: string;
    icon: typeof Inbox;
    count?: number;
  }> = [
    { id: "inbox", label: "Inbox & Extraction", icon: Inbox, count: pendingCount },
    { id: "workflows", label: "Workflow Board", icon: KanbanSquare, count: workflowCount },
    { id: "departments", label: "Department Routing", icon: Building2, count: departmentCount },
  ];

  const handleNavClick = (id: ActiveSection) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const displayName = gmailUser?.displayName || "Elena Vance";
  const displaySubtitle =
    gmailConnected && gmailUser?.email
      ? gmailUser.email
      : "Operations Workflow Desk";
  const avatarSrc =
    gmailConnected && gmailUser?.photoURL
      ? gmailUser.photoURL
      : "/src/assets/images/avatar_ops_lead_1796187777929.jpg";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "MM";

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between px-5 border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="24" height="24" rx="6" fill="#0F172A" />
            <path
              d="M5.5 8.5L12 13L18.5 8.5"
              stroke="#FFFFFF"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M6.5 16H17.5"
              stroke="#60A5FA"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
          <span
            className="text-[15px] font-semibold tracking-tight text-slate-900 whitespace-nowrap"
            style={{ fontFamily: "var(--font-display)" }}
          >
            MailMind AI
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "text-blue-300" : "text-slate-400"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === "number" && (
                <span
                  className={`font-mono text-xs tabular-nums ml-2 shrink-0 ${
                    isActive ? "text-slate-300" : "text-slate-400"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Account profile footer */}
      <div className="p-4 border-t border-slate-200 shrink-0">
        <div className="flex items-center gap-3">
          {!avatarFailed ? (
            <img
              src={avatarSrc}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-slate-900 truncate">
              {displayName}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {displaySubtitle}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-[252px] shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
