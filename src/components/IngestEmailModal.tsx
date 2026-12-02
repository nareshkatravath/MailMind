import { useState, useRef } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { X, Upload, FileText } from "lucide-react";
import { SAMPLE_TEMPLATES } from "../data/seedData";
import type { EnterpriseEmail } from "../types/workflow";

interface IngestEmailModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitEmail: (email: EnterpriseEmail, analyzeImmediately: boolean) => void;
}

function parseRawEml(raw: string, fallbackName: string): {
  senderName: string;
  senderEmail: string;
  subject: string;
  body: string;
} {
  const normalized = raw.replace(/\r\n/g, "\n");
  const separatorIdx = normalized.indexOf("\n\n");
  const headerPart = separatorIdx > -1 ? normalized.slice(0, separatorIdx) : "";
  const bodyPart = separatorIdx > -1 ? normalized.slice(separatorIdx + 2).trim() : normalized.trim();

  const fromMatch = headerPart.match(/^From:\s*(.+)$/im);
  const subjectMatch = headerPart.match(/^Subject:\s*(.+)$/im);

  let senderName = "Imported Sender";
  let senderEmail = "sender@organization.com";

  if (fromMatch?.[1]) {
    const rawFrom = fromMatch[1].trim();
    const angleMatch = rawFrom.match(/^"?([^"<]+)"?\s*<([^>]+)>$/);
    if (angleMatch) {
      senderName = angleMatch[1].trim();
      senderEmail = angleMatch[2].trim();
    } else if (rawFrom.includes("@")) {
      senderEmail = rawFrom;
      senderName = rawFrom.split("@")[0].replace(/[._-]/g, " ");
    } else {
      senderName = rawFrom;
    }
  }

  return {
    senderName,
    senderEmail,
    subject: subjectMatch?.[1]?.trim() || fallbackName.replace(/\.(eml|txt)$/i, ""),
    body: bodyPart || normalized.trim(),
  };
}

export function IngestEmailModal({
  open,
  onClose,
  onSubmitEmail,
}: IngestEmailModalProps) {
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [source, setSource] = useState<"Manual Paste" | "EML Upload">("Manual Paste");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const resetForm = () => {
    setSenderName("");
    setSenderEmail("");
    setSubject("");
    setBody("");
    setSource("Manual Paste");
    setUploadedFileName(null);
    setFormError(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      const parsed = parseRawEml(content, file.name);
      setSenderName(parsed.senderName);
      setSenderEmail(parsed.senderEmail);
      setSubject(parsed.subject);
      setBody(parsed.body);
      setSource("EML Upload");
      setUploadedFileName(file.name);
      setFormError(null);
    } catch {
      setFormError("Unable to read the uploaded file. Please try a plain .eml or .txt file.");
    }
  };

  const applyTemplate = (idx: number) => {
    const tpl = SAMPLE_TEMPLATES[idx];
    if (!tpl) return;
    setSenderName(tpl.senderName);
    setSenderEmail(tpl.senderEmail);
    setSubject(tpl.subject);
    setBody(tpl.body);
    setSource("Manual Paste");
    setUploadedFileName(null);
    setFormError(null);
  };

  const createEmailRecord = (): EnterpriseEmail | null => {
    if (!subject.trim() && !body.trim()) {
      setFormError("Enter an email subject and message body before continuing.");
      return null;
    }
    const idNum = Math.floor(4100 + Math.random() * 890);
    return {
      id: `EM-${idNum}`,
      senderName: senderName.trim() || "Enterprise Sender",
      senderEmail: senderEmail.trim() || "sender@enterprise.com",
      recipient: "ops-intake@northstar-ops.com",
      subject: subject.trim() || "Untitled Business Request",
      receivedAt: new Date().toISOString(),
      body: body.trim(),
      source,
      workflow: null,
    };
  };

  const handleSubmit = (e: FormEvent, analyzeImmediately: boolean) => {
    e.preventDefault();
    const record = createEmailRecord();
    if (!record) return;
    onSubmitEmail(record, analyzeImmediately);
    resetForm();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ingest-email-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2
              id="ingest-email-title"
              className="text-base font-semibold text-slate-900"
            >
              Ingest Business Email
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Paste an email, upload an .eml file, or load a sample scenario for AI workflow extraction.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={(e) => handleSubmit(e, true)}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-5"
        >
          {/* Quick import row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Sample scenarios:</span>
              {SAMPLE_TEMPLATES.map((tpl, idx) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => applyTemplate(idx)}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".eml,.txt,message/rfc822,text/plain"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload .eml / .txt
              </button>
            </div>
          </div>

          {uploadedFileName && (
            <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>Loaded from file: {uploadedFileName}</span>
            </div>
          )}

          {formError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2.5">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="sender-name"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Sender Name
              </label>
              <input
                id="sender-name"
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="e.g. Jordan Rivera"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <div>
              <label
                htmlFor="sender-email"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Sender Email
              </label>
              <input
                id="sender-email"
                type="email"
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="e.g. j.rivera@enterprise.com"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="email-subject"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Subject Line
            </label>
            <input
              id="email-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Q4 Security Compliance Attestation Due Friday"
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label
              htmlFor="email-body"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Unstructured Email Body
            </label>
            <textarea
              id="email-body"
              rows={8}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Paste the complete incoming business email containing requests, deadlines, issues, or deliverables..."
              className="w-full p-3 text-sm leading-relaxed bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 resize-y"
            />
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={(e) => handleSubmit(e, false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              Add to Queue
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Add & Extract Workflow
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
