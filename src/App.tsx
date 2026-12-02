import { useState, useEffect, useCallback, useRef } from "react";
import { Menu, Plus, Play } from "lucide-react";
import { Sidebar } from "./components/Sidebar";
import { InboxWorkspace } from "./components/InboxWorkspace";
import { WorkflowBoard } from "./components/WorkflowBoard";
import { DepartmentRouting } from "./components/DepartmentRouting";
import { IngestEmailModal } from "./components/IngestEmailModal";
import { INITIAL_DEPARTMENTS, INITIAL_EMAILS } from "./data/seedData";
import { analyzeEmailWithAI, generateDraftReplyWithAI } from "./services/api";
import {
  clearCachedGmailToken,
  getGmailAccessToken,
  initGmailAuth,
  signInWithGmail,
  signOutGmail,
} from "./services/gmailAuth";
import {
  fetchRecentGmailInbox,
  GmailAuthExpiredError,
} from "./services/gmailClient";
import type {
  ActiveSection,
  DepartmentRule,
  EnterpriseEmail,
  ExtractedWorkflow,
  GmailAccountInfo,
} from "./types/workflow";

const STORAGE_EMAILS_KEY = "mailmind_emails_v1";
const STORAGE_DEPTS_KEY = "mailmind_departments_v1";

function loadStoredEmails(): EnterpriseEmail[] {
  try {
    const raw = localStorage.getItem(STORAGE_EMAILS_KEY);
    if (!raw) return INITIAL_EMAILS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_EMAILS;
  } catch {
    return INITIAL_EMAILS;
  }
}

function loadStoredDepartments(): DepartmentRule[] {
  try {
    const raw = localStorage.getItem(STORAGE_DEPTS_KEY);
    if (!raw) return INITIAL_DEPARTMENTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_DEPARTMENTS;
  } catch {
    return INITIAL_DEPARTMENTS;
  }
}

const SECTION_BREADCRUMB: Record<ActiveSection, string> = {
  inbox: "Inbox & Extraction",
  workflows: "Workflow Board",
  departments: "Department Routing",
};

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>("inbox");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [ingestOpen, setIngestOpen] = useState(false);

  const [emails, setEmails] = useState<EnterpriseEmail[]>(loadStoredEmails);
  const [departments, setDepartments] = useState<DepartmentRule[]>(loadStoredDepartments);
  const [selectedEmailId, setSelectedEmailId] = useState<string>(
    () => loadStoredEmails()[0]?.id ?? ""
  );

  const [analyzingIds, setAnalyzingIds] = useState<Record<string, boolean>>({});
  const [errorById, setErrorById] = useState<Record<string, string>>({});
  const [draftingId, setDraftingId] = useState<string | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);

  // Live Gmail OAuth + auto-detection state
  const [gmailConnected, setGmailConnected] = useState(false);
  const [gmailUser, setGmailUser] = useState<GmailAccountInfo | null>(null);
  const [gmailSigningIn, setGmailSigningIn] = useState(false);
  const [gmailSyncing, setGmailSyncing] = useState(false);
  const [gmailLastSyncedAt, setGmailLastSyncedAt] = useState<string | null>(null);
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [pollIntervalSec, setPollIntervalSec] = useState<number>(30);
  const [autoExtractGmail, setAutoExtractGmail] = useState<boolean>(true);

  const emailsRef = useRef(emails);
  emailsRef.current = emails;
  const syncInFlightRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EMAILS_KEY, JSON.stringify(emails));
    } catch {
      // ignore storage quota failures
    }
  }, [emails]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DEPTS_KEY, JSON.stringify(departments));
    } catch {
      // ignore storage quota failures
    }
  }, [departments]);

  useEffect(() => {
    const unsubscribe = initGmailAuth(
      (user) => {
        setGmailUser({
          displayName: user.displayName,
          email: user.email,
          photoURL: user.photoURL,
        });
        setGmailConnected(true);
      },
      (signedInUser) => {
        setGmailConnected(false);
        if (signedInUser) {
          setGmailUser({
            displayName: signedInUser.displayName,
            email: signedInUser.email,
            photoURL: signedInUser.photoURL,
          });
        } else {
          setGmailUser(null);
        }
      }
    );
    return unsubscribe;
  }, []);

  const handleAnalyzeEmail = useCallback(
    async (email: EnterpriseEmail) => {
      setAnalyzingIds((prev) => ({ ...prev, [email.id]: true }));
      setErrorById((prev) => {
        const next = { ...prev };
        delete next[email.id];
        return next;
      });

      try {
        const extracted = await analyzeEmailWithAI(email, departments);
        setEmails((prev) =>
          prev.map((item) =>
            item.id === email.id ? { ...item, workflow: extracted } : item
          )
        );
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Could not reach the MailMind AI analysis endpoint.";
        setErrorById((prev) => ({ ...prev, [email.id]: message }));
      } finally {
        setAnalyzingIds((prev) => {
          const next = { ...prev };
          delete next[email.id];
          return next;
        });
      }
    },
    [departments]
  );

  const syncGmailInbox = useCallback(
    async (tokenOverride?: string, isInitialConnect = false) => {
      const token = tokenOverride || getGmailAccessToken();
      if (!token) {
        setGmailConnected(false);
        setGmailError("Sign in with Google to read and monitor your Gmail inbox.");
        return;
      }

      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      setGmailSyncing(true);
      setGmailError(null);

      try {
        const fetched = await fetchRecentGmailInbox(token, 12);
        const existingGmailIds = new Set(
          emailsRef.current
            .map((e) => e.gmailMessageId)
            .filter((id): id is string => Boolean(id))
        );

        const newlyDetected = fetched.filter(
          (msg) => msg.gmailMessageId && !existingGmailIds.has(msg.gmailMessageId)
        );

        setGmailLastSyncedAt(new Date().toISOString());

        if (newlyDetected.length > 0) {
          setEmails((prev) => {
            const seen = new Set(
              prev
                .map((e) => e.gmailMessageId)
                .filter((id): id is string => Boolean(id))
            );
            const uniqueNew = newlyDetected.filter(
              (m) => m.gmailMessageId && !seen.has(m.gmailMessageId)
            );
            return [...uniqueNew, ...prev];
          });

          setSelectedEmailId(newlyDetected[0].id);

          if (autoExtractGmail) {
            // On initial connect, auto-extract the 3 newest incoming emails; on live polls, extract every newly arrived message
            const toExtract = isInitialConnect
              ? newlyDetected.slice(0, 3)
              : newlyDetected;
            for (const msg of toExtract) {
              await handleAnalyzeEmail(msg);
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof GmailAuthExpiredError) {
          clearCachedGmailToken();
          setGmailConnected(false);
          setGmailError(err.message);
        } else {
          const message =
            err instanceof Error
              ? err.message
              : "Unable to read messages from Gmail.";
          setGmailError(message);
        }
      } finally {
        syncInFlightRef.current = false;
        setGmailSyncing(false);
      }
    },
    [autoExtractGmail, handleAnalyzeEmail]
  );

  // Automatic background polling for newly arriving Gmail emails
  useEffect(() => {
    if (!gmailConnected || pollIntervalSec <= 0) return;
    const timer = window.setInterval(() => {
      void syncGmailInbox(undefined, false);
    }, pollIntervalSec * 1000);
    return () => window.clearInterval(timer);
  }, [gmailConnected, pollIntervalSec, syncGmailInbox]);

  const handleConnectGmail = async () => {
    setGmailSigningIn(true);
    setGmailError(null);
    try {
      const { user, accessToken } = await signInWithGmail();
      setGmailUser({
        displayName: user.displayName,
        email: user.email,
        photoURL: user.photoURL,
      });
      setGmailConnected(true);
      await syncGmailInbox(accessToken, true);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Google sign-in was cancelled or could not be completed.";
      setGmailError(message);
    } finally {
      setGmailSigningIn(false);
    }
  };

  const handleDisconnectGmail = async () => {
    try {
      await signOutGmail();
    } finally {
      setGmailConnected(false);
      setGmailUser(null);
      setGmailLastSyncedAt(null);
      setGmailError(null);
    }
  };

  const handleAnalyzeAllPending = async () => {
    const pending = emails.filter((e) => !e.workflow);
    if (pending.length === 0 || batchRunning) return;
    setBatchRunning(true);
    setActiveSection("inbox");
    for (const email of pending) {
      setSelectedEmailId(email.id);
      await handleAnalyzeEmail(email);
    }
    setBatchRunning(false);
  };

  const handleIngestEmail = (email: EnterpriseEmail, analyzeImmediately: boolean) => {
    setEmails((prev) => [email, ...prev]);
    setSelectedEmailId(email.id);
    setActiveSection("inbox");
    if (analyzeImmediately) {
      void handleAnalyzeEmail(email);
    }
  };

  const handleUpdateWorkflow = (
    emailId: string,
    updater: (wf: ExtractedWorkflow) => ExtractedWorkflow
  ) => {
    setEmails((prev) =>
      prev.map((item) => {
        if (item.id !== emailId || !item.workflow) return item;
        return { ...item, workflow: updater(item.workflow) };
      })
    );
  };

  const handleDeleteEmail = (emailId: string) => {
    setEmails((prev) => {
      const next = prev.filter((item) => item.id !== emailId);
      if (selectedEmailId === emailId) {
        setSelectedEmailId(next[0]?.id ?? "");
      }
      return next;
    });
  };

  const handleDraftReply = async (email: EnterpriseEmail, tone: string) => {
    if (!email.workflow) return;
    setDraftingId(email.id);
    setErrorById((prev) => {
      const next = { ...prev };
      delete next[email.id];
      return next;
    });
    try {
      const draft = await generateDraftReplyWithAI(email, email.workflow, tone);
      setEmails((prev) =>
        prev.map((item) =>
          item.id === email.id ? { ...item, draftReply: draft } : item
        )
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Unable to generate acknowledgment reply.";
      setErrorById((prev) => ({ ...prev, [email.id]: message }));
    } finally {
      setDraftingId(null);
    }
  };

  const handleInspectFromBoard = (emailId: string) => {
    setSelectedEmailId(emailId);
    setActiveSection("inbox");
  };

  const pendingCount = emails.filter((e) => !e.workflow).length;
  const workflowCount = emails.filter((e) => Boolean(e.workflow)).length;

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        pendingCount={pendingCount}
        workflowCount={workflowCount}
        departmentCount={departments.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        gmailUser={gmailUser}
        gmailConnected={gmailConnected}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Top bar — SaaS Breadcrumb left, max 2 single-line primary actions right */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm min-w-0"
            >
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                MailMind AI
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate text-sm sm:text-[15px]">
                {SECTION_BREADCRUMB[activeSection]}
              </h1>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {pendingCount > 0 && (
              <button
                type="button"
                disabled={batchRunning}
                onClick={handleAnalyzeAllPending}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 text-blue-700" />
                {batchRunning
                  ? "Analyzing Queue..."
                  : `Analyze Pending (${pendingCount})`}
              </button>
            )}
            <button
              type="button"
              onClick={() => setIngestOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Ingest Email
            </button>
          </div>
        </header>

        {/* Main workspace viewport */}
        <main className="flex-1 min-h-0">
          {activeSection === "inbox" && (
            <InboxWorkspace
              emails={emails}
              departments={departments}
              selectedEmailId={selectedEmailId}
              onSelectEmail={setSelectedEmailId}
              analyzingIds={analyzingIds}
              errorById={errorById}
              onAnalyzeEmail={handleAnalyzeEmail}
              onUpdateWorkflow={handleUpdateWorkflow}
              onDeleteEmail={handleDeleteEmail}
              onDraftReply={handleDraftReply}
              draftingId={draftingId}
              onOpenIngest={() => setIngestOpen(true)}
              gmailConnected={gmailConnected}
              gmailUser={gmailUser}
              gmailSyncing={gmailSyncing}
              gmailSigningIn={gmailSigningIn}
              gmailLastSyncedAt={gmailLastSyncedAt}
              gmailError={gmailError}
              pollIntervalSec={pollIntervalSec}
              onChangePollInterval={setPollIntervalSec}
              autoExtractGmail={autoExtractGmail}
              onToggleAutoExtractGmail={setAutoExtractGmail}
              onConnectGmail={handleConnectGmail}
              onSyncGmailNow={() => void syncGmailInbox(undefined, false)}
              onDisconnectGmail={handleDisconnectGmail}
            />
          )}

          {activeSection === "workflows" && (
            <WorkflowBoard
              emails={emails}
              departments={departments}
              onUpdateWorkflow={handleUpdateWorkflow}
              onInspectEmail={handleInspectFromBoard}
            />
          )}

          {activeSection === "departments" && (
            <DepartmentRouting
              departments={departments}
              emails={emails}
              onAddDepartment={(rule) => setDepartments((prev) => [...prev, rule])}
              onUpdateDepartment={(id, patch) =>
                setDepartments((prev) =>
                  prev.map((d) => (d.id === id ? { ...d, ...patch } : d))
                )
              }
              onDeleteDepartment={(id) =>
                setDepartments((prev) => prev.filter((d) => d.id !== id))
              }
            />
          )}
        </main>
      </div>

      <IngestEmailModal
        open={ingestOpen}
        onClose={() => setIngestOpen(false)}
        onSubmitEmail={handleIngestEmail}
      />
    </div>
  );
}
