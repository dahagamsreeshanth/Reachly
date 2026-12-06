import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Search,
  Server,
  ShieldAlert,
  Sparkles,
  User
} from "lucide-react";
import { apiRequest } from "../api";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  CircularMeter,
  EmptyState,
  Input,
  SkeletonCard,
  Table,
  Tabs,
  useToast
} from "../components/ui";

function getConfidenceVariant(confidence) {
  if (confidence === "Found") return "success";
  if (confidence === "Likely") return "warning";
  return "neutral";
}

function ContactDirectoryView() {
  const [contacts, setContacts] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function loadContacts() {
    setLoading(true);
    setError("");
    apiRequest("/api/contacts")
      .then((data) => setContacts(data.contacts || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadContacts();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter((c) =>
      [c.name, c.role, c.company, c.city, ...(c.domains || [])]
        .filter(Boolean)
        .some((val) => val.toLowerCase().includes(q))
    );
  }, [contacts, query]);

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Contacts Directory</h1>
          <p className="ui-page-desc">
            Inspect any founder&apos;s background, verified sources, and candidate email patterns.
          </p>
        </div>
        <Button variant="secondary" to="/matches">
          View ranked matches
        </Button>
      </div>

      {!loading && !error && contacts.length > 0 && (
        <div style={{ marginBottom: "var(--space-16)", maxWidth: "420px" }}>
          <Input
            aria-label="Filter contacts"
            placeholder="Search by founder, company, city, or domain..."
            icon={<Search size={15} />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}

      {loading && (
        <div className="matches-grid">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {!loading && error && (
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
            <span style={{ color: "var(--danger)" }}>{error}</span>
            <Button variant="secondary" size="sm" onClick={loadContacts}>
              Retry
            </Button>
          </div>
        </Card>
      )}

      {!loading && !error && contacts.length === 0 && (
        <EmptyState
          icon={<User size={20} />}
          title="No contacts in the database"
          description="Seed data/startups.json or add a startup to inspect founder profiles."
          action={
            <Button variant="primary" to="/add-company">
              Add company
            </Button>
          }
        />
      )}

      {!loading && !error && contacts.length > 0 && filtered.length === 0 && (
        <EmptyState
          icon={<Search size={20} />}
          title="No contacts match your search"
          description="Try a different founder name, company, or city."
          action={
            <Button variant="secondary" onClick={() => setQuery("")}>
              Clear search
            </Button>
          }
        />
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="matches-grid">
          {filtered.map((contact) => (
            <Card key={contact.id} style={{ display: "flex", flexDirection: "column", gap: "var(--space-12)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <Avatar name={contact.name} size={42} />
                <div>
                  <div style={{ fontWeight: 600 }}>{contact.name}</div>
                  <div style={{ color: "var(--text-secondary)", fontSize: "var(--text-body)" }}>
                    {contact.role} at <strong style={{ color: "var(--text)" }}>{contact.company}</strong>
                  </div>
                  {contact.city && (
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "var(--text-caption)", color: "var(--text-muted)" }}>
                      <MapPin size={12} aria-hidden="true" />
                      {contact.city}
                    </div>
                  )}
                </div>
              </div>

              {contact.domains?.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {contact.domains.map((dom) => (
                    <Badge key={dom} variant="neutral">
                      {dom}
                    </Badge>
                  ))}
                </div>
              )}

              <div className="btn-row" style={{ marginTop: "auto", paddingTop: "8px", borderTop: "1px solid var(--border)" }}>
                <Button variant="secondary" size="sm" to={`/contacts/${contact.id}`}>
                  View profile
                </Button>
                <Button variant="primary" size="sm" to={`/review?contactId=${contact.id}`}>
                  <Mail size={14} aria-hidden="true" />
                  Draft email
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ContactProfilePage() {
  const { id } = useParams();
  if (!id) return <ContactDirectoryView />;
  return <ContactDetailView contactId={id} />;
}

function ContactDetailView({ contactId }) {
  const { showToast } = useToast();
  const [detail, setDetail] = useState(null);
  const [emailFinder, setEmailFinder] = useState(null);
  const [activeTab, setActiveTab] = useState("background");
  const [copiedAddress, setCopiedAddress] = useState("");
  const [expandedPattern, setExpandedPattern] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function fetchContact() {
    setLoading(true);
    setError("");

    Promise.all([
      apiRequest(`/api/contacts/${encodeURIComponent(contactId)}`),
      apiRequest(`/api/email-finder/${encodeURIComponent(contactId)}`)
    ])
      .then(([contactData, finderData]) => {
        setDetail(contactData);
        setEmailFinder(finderData);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    fetchContact();
  }, [contactId]);

  async function handleCopy(address) {
    try {
      await navigator.clipboard.writeText(address);
      setCopiedAddress(address);
      showToast({
        title: "Copied candidate pattern",
        description: `${address} (for research reference only — never sent to directly).`,
        variant: "success",
        duration: 2500
      });
      setTimeout(() => setCopiedAddress(""), 2000);
    } catch {
      showToast({
        title: "Copy failed",
        description: "Clipboard permission is unavailable in this browser.",
        variant: "danger"
      });
    }
  }

  if (loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-16)" }}>
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon={<User size={20} />}
        title="Could not load contact profile"
        description={error}
        action={
          <>
            <Button variant="secondary" to="/matches">
              Back to matches
            </Button>
            <Button variant="primary" onClick={fetchContact}>
              Retry
            </Button>
          </>
        }
      />
    );
  }

  const { contact, startup, match } = detail;

  const tabs = [
    { id: "background", label: "Background", icon: <User size={14} /> },
    { id: "sources", label: "Sources", icon: <FileText size={14} /> },
    { id: "emails", label: "Email patterns", icon: <Mail size={14} /> }
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-16)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
        <Button variant="ghost" size="sm" to="/matches">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to matches
        </Button>
      </div>

      {/* Hero Card */}
      <Card>
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "var(--space-16)",
            flexWrap: "wrap"
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "var(--space-16)", minWidth: 0 }}>
            <Avatar name={contact.name} size={56} />
            <div style={{ minWidth: 0 }}>
              <h1 className="ui-page-title" style={{ fontSize: "1.5rem" }}>
                {contact.name}
              </h1>
              <p style={{ margin: "4px 0 8px", color: "var(--text-secondary)" }}>
                {contact.role} at <strong style={{ color: "var(--text)" }}>{contact.company}</strong>
              </p>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", fontSize: "var(--text-caption)", color: "var(--text-muted)" }}>
                {contact.city && (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                    <MapPin size={13} aria-hidden="true" />
                    {contact.city}
                  </span>
                )}
                {contact.sourceUrl && (
                  <a
                    href={contact.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
                  >
                    Public source
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <Button variant="primary" to={`/review?contactId=${contact.id}`}>
            <Mail size={16} aria-hidden="true" />
            Draft cold email
          </Button>
        </div>
      </Card>

      {/* Why Relevant Card */}
      {match && match.score > 0 && (
        <Card>
          <CardHeader
            title="Why relevant to you"
            description="Shared overlaps detected between your saved profile and this founder."
            action={
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Sparkles size={15} color="var(--primary)" aria-hidden="true" />
                <CircularMeter value={match.score} max={Math.max(10, match.score)} size={42} />
              </div>
            }
          />
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "8px" }}>
            {match.reasons.map((reason, idx) => (
              <li
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  color: "var(--text-secondary)"
                }}
              >
                <span
                  style={{
                    width: "20px",
                    height: "20px",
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
                  <Check size={12} />
                </span>
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Tab Navigation */}
      <div>
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} ariaLabel="Contact profile sections" />
      </div>

      {/* Tab 1: Background */}
      {activeTab === "background" && (
        <Card role="tabpanel">
          <CardHeader title="Experience & background" />

          {contact.bio && (
            <p style={{ margin: "0 0 var(--space-16)", color: "var(--text-secondary)" }}>
              {contact.bio}
            </p>
          )}

          <div className="grid-2" style={{ marginBottom: "var(--space-16)" }}>
            <div>
              <div className="ui-label">College</div>
              <p style={{ margin: "4px 0 0", color: "var(--text-secondary)" }}>
                {contact.college || "Not specified"}
              </p>
            </div>
            <div>
              <div className="ui-label">Company domain</div>
              <p className="mono" style={{ margin: "4px 0 0", color: "var(--text-secondary)" }}>
                {contact.companyDomain || "Not specified"}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-16)" }}>
            <div>
              <div className="ui-label" style={{ marginBottom: "6px" }}>Past companies</div>
              <div className="chip-list">
                {contact.pastCompanies?.length > 0 ? (
                  contact.pastCompanies.map((c) => (
                    <Badge key={c} variant="neutral">
                      {c}
                    </Badge>
                  ))
                ) : (
                  <span className="ui-hint">None recorded</span>
                )}
              </div>
            </div>

            <div>
              <div className="ui-label" style={{ marginBottom: "6px" }}>Skills</div>
              <div className="chip-list">
                {contact.skills?.length > 0 ? (
                  contact.skills.map((s) => (
                    <Badge key={s} variant="primary">
                      {s}
                    </Badge>
                  ))
                ) : (
                  <span className="ui-hint">None recorded</span>
                )}
              </div>
            </div>

            <div>
              <div className="ui-label" style={{ marginBottom: "6px" }}>Domains</div>
              <div className="chip-list">
                {contact.domains?.length > 0 ? (
                  contact.domains.map((d) => (
                    <Badge key={d} variant="info">
                      {d}
                    </Badge>
                  ))
                ) : (
                  <span className="ui-hint">None recorded</span>
                )}
              </div>
            </div>
          </div>

          {startup && (
            <div style={{ marginTop: "var(--space-24)", paddingTop: "var(--space-16)", borderTop: "1px solid var(--border)" }}>
              <div className="ui-label">About {startup.name}</div>
              <p style={{ margin: "4px 0 0", color: "var(--text-secondary)" }}>
                {startup.sector ? `[${startup.sector}] ` : ""}
                {startup.whyInteresting}
              </p>
            </div>
          )}
        </Card>
      )}

      {/* Tab 2: Sources */}
      {activeTab === "sources" && (
        <Card role="tabpanel">
          <CardHeader
            title="Verified data sources"
            description="Public references recorded for each field in the curated dataset."
          />
          <Table
            columns={[
              { key: "field", label: "Field" },
              { key: "value", label: "Recorded Value" },
              { key: "source", label: "Source Reference" }
            ]}
          >
            <tr>
              <td><strong>Founder & Role</strong></td>
              <td>{contact.name} — {contact.role}</td>
              <td>
                {contact.sourceUrl ? (
                  <a href={contact.sourceUrl} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                    Public profile <ExternalLink size={12} aria-hidden="true" />
                  </a>
                ) : (
                  <span className="ui-hint">No source URL</span>
                )}
              </td>
            </tr>
            <tr>
              <td><strong>Education</strong></td>
              <td>{contact.college || "—"}</td>
              <td>
                {contact.sourceUrl ? (
                  <a href={contact.sourceUrl} target="_blank" rel="noreferrer">
                    Same primary source
                  </a>
                ) : "—"}
              </td>
            </tr>
            <tr>
              <td><strong>Past Companies</strong></td>
              <td>{contact.pastCompanies?.length ? contact.pastCompanies.join(", ") : "—"}</td>
              <td>
                {contact.sourceUrl ? (
                  <a href={contact.sourceUrl} target="_blank" rel="noreferrer">
                    Same primary source
                  </a>
                ) : "—"}
              </td>
            </tr>
            <tr>
              <td><strong>Company Website</strong></td>
              <td className="mono">{contact.companyDomain || "—"}</td>
              <td>
                {contact.companyDomain ? (
                  <a href={`https://${contact.companyDomain}`} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                    https://{contact.companyDomain} <ExternalLink size={12} aria-hidden="true" />
                  </a>
                ) : "—"}
              </td>
            </tr>
            <tr>
              <td><strong>Email Pattern Source</strong></td>
              <td>{emailFinder?.knownEmailPattern || "Not specified (guessing patterns only)"}</td>
              <td>
                {emailFinder?.publicEmailSourceUrl ? (
                  <a href={emailFinder.publicEmailSourceUrl} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                    Published email source <ExternalLink size={12} aria-hidden="true" />
                  </a>
                ) : (
                  <span className="ui-hint">None recorded</span>
                )}
              </td>
            </tr>
          </Table>
          {contact.notes && (
            <p style={{ margin: "var(--space-16) 0 0", color: "var(--text-secondary)", fontSize: "var(--text-caption)" }}>
              <strong>Research notes:</strong> {contact.notes}
            </p>
          )}
        </Card>
      )}

      {/* Tab 3: Email Patterns */}
      {activeTab === "emails" && emailFinder && (
        <Card role="tabpanel">
          <CardHeader
            title="Candidate email patterns"
            description="Generated from the founder's name and domain MX + SPF records for research reference."
            action={
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <Badge variant={emailFinder.mxStatus.ok ? "success" : "danger"}>
                  {emailFinder.mxStatus.message}
                </Badge>
                {emailFinder.provider && (
                  <Badge variant="neutral">
                    <Server size={12} aria-hidden="true" />
                    Provider: {emailFinder.providerLabel || emailFinder.provider}
                  </Badge>
                )}
              </div>
            }
          />

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              padding: "10px 14px",
              borderRadius: "var(--radius-control)",
              background: "var(--primary-soft)",
              color: "var(--primary)",
              fontSize: "var(--text-caption)",
              fontWeight: 500,
              marginBottom: "var(--space-16)"
            }}
          >
            <ShieldAlert size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>
              These candidate patterns are <strong>never</strong> used for sending. Test sends only
              ever go to your configured <code>TEST_RECIPIENT</code> inbox.
            </span>
          </div>

          {emailFinder.publicEmailSourceUrl && (
            <p style={{ margin: "0 0 var(--space-16)", fontSize: "var(--text-body)" }}>
              <strong>Public source:</strong>{" "}
              <a href={emailFinder.publicEmailSourceUrl} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                {emailFinder.publicEmailSourceUrl} <ExternalLink size={12} aria-hidden="true" />
              </a>
            </p>
          )}

          <Table
            columns={[
              { key: "pattern", label: "Pattern" },
              { key: "address", label: "Candidate address" },
              { key: "confidence", label: "Confidence" },
              { key: "actions", label: "" }
            ]}
          >
            {emailFinder.candidates.map((item) => {
              const isCopied = copiedAddress === item.candidateEmail;
              const isExpanded = expandedPattern === item.patternKey;
              const evidenceList = Array.isArray(item.evidence) ? item.evidence : [];
              const sourceLink = item.sourceUrl || emailFinder.publicEmailSourceUrl;

              return (
                <Fragment key={item.patternKey}>
                  <tr>
                    <td>
                      <code>{item.patternKey}</code>
                    </td>
                    <td className="mono">{item.candidateEmail}</td>
                    <td>
                      <Badge variant={getConfidenceVariant(item.confidence)}>
                        {item.confidence}
                      </Badge>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div className="btn-row" style={{ justifyContent: "flex-end" }}>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedPattern((prev) =>
                              prev === item.patternKey ? "" : item.patternKey
                            )
                          }
                        >
                          <span>Why?</span>
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCopy(item.candidateEmail)}
                          aria-label={`Copy ${item.candidateEmail}`}
                        >
                          {isCopied ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                          <span>{isCopied ? "Copied" : "Copy"}</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr>
                      <td colSpan={4} style={{ background: "var(--bg)", paddingTop: "10px", paddingBottom: "12px" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "var(--text-caption)", color: "var(--text-secondary)" }}>
                          <div style={{ fontWeight: 600, color: "var(--text)" }}>
                            Evidence for <code>{item.patternKey}</code> ({item.confidence})
                          </div>
                          {evidenceList.length > 0 ? (
                            <ul style={{ margin: 0, paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "3px" }}>
                              {evidenceList.map((reason, idx) => (
                                <li key={idx}>{reason}</li>
                              ))}
                            </ul>
                          ) : (
                            <span>No additional evidence recorded.</span>
                          )}
                          {sourceLink && (
                            <div>
                              <strong>Source:</strong>{" "}
                              <a
                                href={sourceLink}
                                target="_blank"
                                rel="noreferrer"
                                style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
                              >
                                {sourceLink} <ExternalLink size={12} aria-hidden="true" />
                              </a>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </Table>

          <div style={{ marginTop: "var(--space-16)", display: "flex", justifyContent: "flex-end" }}>
            <Link to={`/review?contactId=${contact.id}`} className="ui-btn ui-btn-primary ui-btn-sm">
              <Mail size={14} aria-hidden="true" />
              Proceed to Email Review
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
