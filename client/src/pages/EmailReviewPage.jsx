import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Check,
  ExternalLink,
  Info,
  Lock,
  Mail,
  RotateCcw,
  Save,
  Send,
  Sparkles
} from "lucide-react";
import { apiRequest } from "../api";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  Select,
  SkeletonCard,
  Textarea,
  Tooltip,
  useToast
} from "../components/ui";

function countWords(text) {
  const trimmed = String(text || "").trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export default function EmailReviewPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialContactId = searchParams.get("contactId") || "";

  const [contacts, setContacts] = useState([]);
  const [selectedContactId, setSelectedContactId] = useState(initialContactId);

  const [initialDraft, setInitialDraft] = useState({ subject: "", body: "" });
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [reasons, setReasons] = useState([]);
  const [polishedWithLlm, setPolishedWithLlm] = useState(false);
  const [testRecipientConfigured, setTestRecipientConfigured] = useState(true);

  const [loadingContacts, setLoadingContacts] = useState(true);
  const [drafting, setDrafting] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [error, setError] = useState("");
  const [sendSuccess, setSendSuccess] = useState(null);

  useEffect(() => {
    apiRequest("/api/contacts")
      .then((data) => {
        const list = data.contacts || [];
        setContacts(list);
        if (!initialContactId && list.length > 0) {
          setSelectedContactId(list[0].id);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoadingContacts(false));
  }, [initialContactId]);

  useEffect(() => {
    if (!selectedContactId) return;
    loadDraft(selectedContactId);
  }, [selectedContactId]);

  async function loadDraft(contactId) {
    setError("");
    setSendSuccess(null);
    setDrafting(true);

    try {
      const data = await apiRequest("/api/email/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactId })
      });

      setInitialDraft({ subject: data.subject, body: data.body });
      setSubject(data.subject);
      setBody(data.body);
      setReasons(data.reasons || []);
      setPolishedWithLlm(Boolean(data.polishedWithLlm));
      setTestRecipientConfigured(Boolean(data.testRecipientConfigured));
    } catch (err) {
      setError(err.message);
    } finally {
      setDrafting(false);
    }
  }

  function handleResetToDraft() {
    setSubject(initialDraft.subject);
    setBody(initialDraft.body);
    showToast({
      title: "Draft restored",
      description: "Reverted your edits back to the generated template.",
      variant: "info",
      duration: 2200
    });
  }

  async function handleSaveDraft() {
    if (!selectedContactId || !subject.trim() || !body.trim()) {
      setError("Subject and body are required before saving a draft.");
      return;
    }

    setError("");
    setSavingDraft(true);

    try {
      await apiRequest("/api/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: selectedContactId,
          subject,
          body
        })
      });

      showToast({
        title: "Saved to Tracker",
        description: "Recorded as Drafted in your Outreach Tracker.",
        variant: "success"
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingDraft(false);
    }
  }

  async function handleSendTest(e) {
    e.preventDefault();
    if (!selectedContactId) return;

    setError("");
    setSending(true);

    try {
      const data = await apiRequest("/api/email/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: selectedContactId,
          subject,
          body
        })
      });

      setSendSuccess(data);
      showToast({
        title: "Test send delivered",
        description: `Sent to TEST_RECIPIENT (${data.sentTo}) and logged as Test send.`,
        variant: "success"
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  function handleSelectContact(nextId) {
    setSelectedContactId(nextId);
    setSearchParams({ contactId: nextId });
  }

  const selectedContact = contacts.find((c) => c.id === selectedContactId) || null;
  const wordCount = countWords(body);
  const testInboxLabel = sendSuccess?.sentTo
    ? `Test inbox: ${sendSuccess.sentTo}`
    : testRecipientConfigured
      ? "Test inbox: TEST_RECIPIENT (configured on server)"
      : "Test inbox: TEST_RECIPIENT not configured in .env";

  const isModified =
    subject !== initialDraft.subject || body !== initialDraft.body;

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Review & Test Send</h1>
          <p className="ui-page-desc">
            Refine your fact-grounded draft, preview how it reads, and send only to your test inbox.
          </p>
        </div>
        <Button variant="secondary" to="/tracker">
          Open tracker
        </Button>
      </div>

      {loadingContacts && (
        <div className="review-grid">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {!loadingContacts && contacts.length === 0 && (
        <EmptyState
          icon={<Mail size={20} />}
          title="No founders available to draft"
          description="Add startups or seed the database before generating outreach drafts."
          action={
            <Button variant="primary" to="/add-company">
              Add company
            </Button>
          }
        />
      )}

      {!loadingContacts && contacts.length > 0 && (
        <div className="review-grid">
          {/* Left Column: Composer */}
          <Card>
            <form onSubmit={handleSendTest} style={{ display: "flex", flexDirection: "column", gap: "var(--space-16)" }}>
              <Select
                label="Founder context (for shared-fact personalization)"
                value={selectedContactId}
                onChange={(e) => handleSelectContact(e.target.value)}
                options={contacts.map((c) => ({
                  value: c.id,
                  label: `${c.name} — ${c.role} at ${c.company}`
                }))}
              />

              {/* Read-only Locked Test Recipient Field */}
              <div className="ui-field">
                <div className="ui-label-row">
                  <span className="ui-label">To</span>
                  <Badge variant={sendSuccess ? "success" : "primary"}>
                    {sendSuccess ? "Test send" : "Test-send mode only"}
                  </Badge>
                </div>
                <div className="email-to-readonly" aria-readonly="true">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                    <Lock size={14} color="var(--primary)" aria-hidden="true" />
                    <span className="mono" style={{ overflowWrap: "anywhere" }}>
                      {testInboxLabel}
                    </span>
                  </span>
                  <Tooltip content="Hardcoded safety rule: the server ignores any client recipient and only delivers to your TEST_RECIPIENT env var.">
                    <button
                      type="button"
                      className="ui-btn ui-btn-ghost ui-btn-sm"
                      style={{ height: "24px", padding: "0 4px" }}
                      aria-label="Test inbox safety details"
                    >
                      <Info size={15} />
                    </button>
                  </Tooltip>
                </div>
              </div>

              {error && (
                <div className="alert alert-danger" style={{ marginBottom: 0 }}>
                  {error}
                </div>
              )}

              <Input
                label="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                disabled={drafting}
                required
              />

              <Textarea
                label="Email body"
                labelRight={
                  <Badge variant={wordCount <= 120 ? "success" : "warning"}>
                    {wordCount} words {wordCount <= 120 ? "(target ≤ 120)" : "(over 120 words)"}
                  </Badge>
                }
                style={{ minHeight: "220px" }}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                disabled={drafting}
                required
              />

              <div className="btn-row">
                <Button
                  type="submit"
                  variant="primary"
                  loading={sending}
                  disabled={drafting || savingDraft}
                >
                  <Send size={15} aria-hidden="true" />
                  Send test to myself
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  loading={savingDraft}
                  disabled={drafting || sending}
                  onClick={handleSaveDraft}
                >
                  <Save size={15} aria-hidden="true" />
                  Save as draft
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  disabled={drafting || sending || savingDraft || !isModified}
                  onClick={handleResetToDraft}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  Reset to draft
                </Button>
              </div>
            </form>
          </Card>

          {/* Right Column: Live Email Preview & Why This Email */}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-16)" }}>
            <Card>
              <CardHeader
                title="Live email preview"
                action={
                  <Badge variant={sendSuccess ? "success" : "neutral"}>
                    {sendSuccess ? "Test send" : "Draft preview"}
                  </Badge>
                }
              />

              <div className="email-preview-header">
                {selectedContact && (
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                    <Avatar name={selectedContact.name} size={32} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.875rem" }}>{selectedContact.name}</div>
                      <div style={{ fontSize: "var(--text-caption)", color: "var(--text-muted)" }}>
                        {selectedContact.role} at {selectedContact.company}
                      </div>
                    </div>
                  </div>
                )}
                <div style={{ fontSize: "var(--text-caption)", color: "var(--text-muted)" }}>
                  <strong>To:</strong> <span className="mono">{testInboxLabel}</span>
                </div>
                <div style={{ fontSize: "var(--text-body)" }}>
                  <strong>Subject:</strong>{" "}
                  {sendSuccess ? `[TEST SEND] ${subject}` : subject || "(No subject)"}
                </div>
              </div>

              {drafting ? (
                <SkeletonCard />
              ) : (
                <div className="email-preview-body">{body || "Generating draft..."}</div>
              )}

              {sendSuccess && (
                <div
                  className="alert alert-success"
                  style={{ marginTop: "var(--space-16)", marginBottom: 0 }}
                >
                  <div style={{ fontWeight: 600, marginBottom: "4px" }}>
                    Test send recorded in Tracker
                  </div>
                  <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", fontSize: "var(--text-caption)" }}>
                    {sendSuccess.previewUrl && (
                      <a
                        href={sendSuccess.previewUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontWeight: 600 }}
                      >
                        Open Ethereal email <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    )}
                    <Link to="/tracker" style={{ fontWeight: 600 }}>
                      View in Tracker →
                    </Link>
                  </div>
                </div>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Why this email"
                description="Shared facts used to personalize this draft without inventing claims."
                action={
                  <Badge variant="neutral">
                    <Sparkles size={12} aria-hidden="true" />
                    {polishedWithLlm ? "Ollama polished" : "Template draft"}
                  </Badge>
                }
              />

              {reasons.length > 0 ? (
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "8px" }}>
                  {reasons.map((reason, idx) => (
                    <li key={idx} style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-secondary)" }}>
                      <span
                        style={{
                          width: "18px",
                          height: "18px",
                          borderRadius: "999px",
                          background: "var(--success-bg)",
                          color: "var(--success)",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0
                        }}
                        aria-hidden="true"
                      >
                        <Check size={11} />
                      </span>
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "var(--text-body)" }}>
                  No overlap found with your saved profile — using a neutral company-only opener.
                </p>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
