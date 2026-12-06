import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ClipboardList, Search, ShieldCheck, Sparkles } from "lucide-react";
import { apiRequest } from "../api";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  SkeletonCard,
  Table,
  useToast
} from "../components/ui";

const STATUS_META = {
  drafted: { label: "Drafted", variant: "neutral" },
  sent: { label: "Sent (test)", variant: "info" },
  replied: { label: "Replied", variant: "success" },
  no_reply: { label: "No reply", variant: "warning" }
};

const STATUS_OPTIONS = [
  { value: "drafted", label: "Drafted" },
  { value: "sent", label: "Sent (test)" },
  { value: "replied", label: "Replied" },
  { value: "no_reply", label: "No reply" }
];

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

export default function TrackerPage() {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [draftNotes, setDraftNotes] = useState({});
  const [savingId, setSavingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  function loadOutreach() {
    setLoading(true);
    setError("");
    apiRequest("/api/outreach")
      .then((data) => {
        const list = data.outreach || [];
        setRows(list);
        const notesMap = {};
        for (const item of list) {
          notesMap[item._id] = item.notes || "";
        }
        setDraftNotes(notesMap);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadOutreach();
  }, []);

  async function updateOutreach(id, patch, successTitle) {
    setSavingId(id);
    try {
      const data = await apiRequest(`/api/outreach/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch)
      });

      setRows((prev) =>
        prev.map((row) => (row._id === id ? { ...row, ...data.outreach } : row))
      );
      showToast({
        title: successTitle,
        variant: "success",
        duration: 2200
      });
    } catch (err) {
      showToast({
        title: "Update failed",
        description: err.message,
        variant: "danger"
      });
    } finally {
      setSavingId("");
    }
  }

  const summary = useMemo(() => {
    const counts = { drafted: 0, sent: 0, replied: 0, no_reply: 0 };
    for (const r of rows) {
      if (counts[r.status] !== undefined) counts[r.status] += 1;
    }
    return counts;
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      const statusOk = statusFilter === "all" || row.status === statusFilter;
      const searchOk =
        !q ||
        [row.contactName, row.contactCompany, row.subject, row.notes]
          .filter(Boolean)
          .some((val) => val.toLowerCase().includes(q));
      return statusOk && searchOk;
    });
  }, [rows, searchQuery, statusFilter]);

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Outreach Tracker</h1>
          <p className="ui-page-desc">
            Monitor test-sent emails, update conversation outcomes, and store follow-up notes.
          </p>
        </div>
        <Button variant="secondary" to="/matches">
          <Sparkles size={15} aria-hidden="true" />
          Find founders
        </Button>
      </div>

      {loading && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-16)" }}>
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {!loading && error && (
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
            <span style={{ color: "var(--danger)" }}>{error}</span>
            <Button variant="secondary" size="sm" onClick={loadOutreach}>
              Retry
            </Button>
          </div>
        </Card>
      )}

      {!loading && !error && rows.length === 0 && (
        <EmptyState
          icon={<ClipboardList size={20} />}
          title="No outreach logged yet"
          description="Pick a matched founder, review your personalized draft, and save a draft or send a test email to your own inbox."
          action={
            <Button variant="primary" to="/matches">
              Go to Matches
            </Button>
          }
        />
      )}

      {!loading && !error && rows.length > 0 && (
        <>
          {/* Summary Strip */}
          <div className="tracker-summary-grid">
            {STATUS_OPTIONS.map((opt) => {
              const meta = STATUS_META[opt.value];
              return (
                <Card key={opt.value} compact>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                    <span style={{ fontSize: "1.25rem", fontWeight: 700 }}>
                      {summary[opt.value]}
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Search & Status Filter Toolbar */}
          <Card compact style={{ marginBottom: "var(--space-16)" }}>
            <div className="matches-filter-row">
              <div style={{ flex: 1, minWidth: "220px", maxWidth: "360px" }}>
                <Input
                  aria-label="Search outreach"
                  placeholder="Search contact, company, or subject..."
                  icon={<Search size={15} />}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" }}>
                <button
                  type="button"
                  className={`filter-chip ${statusFilter === "all" ? "active" : ""}`}
                  onClick={() => setStatusFilter("all")}
                >
                  All ({rows.length})
                </button>
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`filter-chip ${statusFilter === opt.value ? "active" : ""}`}
                    onClick={() => setStatusFilter(opt.value)}
                  >
                    {opt.label} ({summary[opt.value]})
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {filteredRows.length === 0 ? (
            <EmptyState
              icon={<Search size={20} />}
              title="No matching outreach records"
              description="Clear your search query or status filter to view all records."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("all");
                  }}
                >
                  Reset filters
                </Button>
              }
            />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="tracker-desktop-table">
                <Table
                  columns={[
                    { key: "contact", label: "Contact" },
                    { key: "company", label: "Company" },
                    { key: "subject", label: "Subject" },
                    { key: "status", label: "Status" },
                    { key: "date", label: "Date" },
                    { key: "notes", label: "Notes" }
                  ]}
                >
                  {filteredRows.map((row) => {
                    const meta = STATUS_META[row.status] || STATUS_META.drafted;
                    const isBusy = savingId === row._id;
                    return (
                      <tr key={row._id}>
                        <td>
                          <Link
                            to={`/contacts/${row.contactId}`}
                            style={{ display: "inline-flex", alignItems: "center", gap: "10px", color: "var(--text)", fontWeight: 600 }}
                          >
                            <Avatar name={row.contactName} size={32} />
                            <div>
                              <div>{row.contactName}</div>
                              {row.contactRole && (
                                <div className="ui-hint" style={{ fontWeight: 400 }}>
                                  {row.contactRole}
                                </div>
                              )}
                            </div>
                          </Link>
                        </td>
                        <td>{row.contactCompany || "—"}</td>
                        <td style={{ maxWidth: "240px" }}>
                          <div style={{ fontWeight: 500 }}>{row.subject}</div>
                          {row.status === "sent" && (
                            <Badge variant="info" style={{ marginTop: "4px" }}>
                              <ShieldCheck size={11} aria-hidden="true" />
                              Test send
                            </Badge>
                          )}
                        </td>
                        <td style={{ minWidth: "155px" }}>
                          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                            <Badge variant={meta.variant}>{meta.label}</Badge>
                            <Select
                              aria-label={`Status for ${row.contactName}`}
                              value={row.status}
                              disabled={isBusy}
                              onChange={(e) =>
                                updateOutreach(row._id, { status: e.target.value }, "Status updated")
                              }
                              options={STATUS_OPTIONS}
                            />
                          </div>
                        </td>
                        <td style={{ whiteSpace: "nowrap", fontSize: "var(--text-caption)", color: "var(--text-muted)" }}>
                          {formatDate(row.sentAt || row.createdAt)}
                        </td>
                        <td style={{ minWidth: "220px" }}>
                          <div style={{ display: "flex", gap: "6px" }}>
                            <Input
                              aria-label={`Notes for ${row.contactName}`}
                              value={draftNotes[row._id] ?? ""}
                              onChange={(e) =>
                                setDraftNotes((prev) => ({ ...prev, [row._id]: e.target.value }))
                              }
                              placeholder="Add follow-up note..."
                            />
                            <Button
                              variant="secondary"
                              size="sm"
                              style={{ height: "38px" }}
                              loading={isBusy}
                              aria-label={`Save note for ${row.contactName}`}
                              onClick={() =>
                                updateOutreach(
                                  row._id,
                                  { notes: draftNotes[row._id] ?? "" },
                                  "Note saved"
                                )
                              }
                            >
                              <Check size={14} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </Table>
              </div>

              {/* Mobile Card List (under 768px) */}
              <div className="tracker-mobile-cards">
                {filteredRows.map((row) => {
                  const meta = STATUS_META[row.status] || STATUS_META.drafted;
                  const isBusy = savingId === row._id;
                  return (
                    <Card key={row._id} compact style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                        <Link
                          to={`/contacts/${row.contactId}`}
                          style={{ display: "inline-flex", alignItems: "center", gap: "10px", color: "var(--text)", fontWeight: 600 }}
                        >
                          <Avatar name={row.contactName} size={34} />
                          <div>
                            <div>{row.contactName}</div>
                            <div className="ui-hint" style={{ fontWeight: 400 }}>
                              {row.contactCompany}
                            </div>
                          </div>
                        </Link>
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </div>

                      <div>
                        <div style={{ fontWeight: 500 }}>{row.subject}</div>
                        <div className="ui-hint">{formatDate(row.sentAt || row.createdAt)}</div>
                      </div>

                      <Select
                        label="Status"
                        value={row.status}
                        disabled={isBusy}
                        onChange={(e) =>
                          updateOutreach(row._id, { status: e.target.value }, "Status updated")
                        }
                        options={STATUS_OPTIONS}
                      />

                      <div style={{ display: "flex", gap: "8px", alignItems: "flex-end" }}>
                        <div style={{ flex: 1 }}>
                          <Input
                            label="Notes"
                            value={draftNotes[row._id] ?? ""}
                            onChange={(e) =>
                              setDraftNotes((prev) => ({ ...prev, [row._id]: e.target.value }))
                            }
                            placeholder="Add follow-up note..."
                          />
                        </div>
                        <Button
                          variant="secondary"
                          loading={isBusy}
                          onClick={() =>
                            updateOutreach(
                              row._id,
                              { notes: draftNotes[row._id] ?? "" },
                              "Note saved"
                            )
                          }
                        >
                          Save
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
