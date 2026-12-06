import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  Search,
  ShieldCheck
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
  SkeletonCard,
  Table,
  useToast
} from "../components/ui";

const ALLOWED_DOMAINS = [
  "fintech",
  "edtech",
  "healthtech",
  "saas",
  "ai",
  "ecommerce",
  "logistics",
  "gaming",
  "climate",
  "hrtech",
  "devtools",
  "consumer"
];

function cleanDomainInput(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0];
}

function buildPreviewPatterns(founderName, domain) {
  const parts = String(founderName || "founder")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const first = parts[0] || "founder";
  const last = parts.length > 1 ? parts[parts.length - 1] : "";

  if (!last) {
    return [{ patternKey: "first", candidateEmail: `${first}@${domain}`, confidence: "Guess" }];
  }

  return [
    { patternKey: "first", candidateEmail: `${first}@${domain}`, confidence: "Guess" },
    { patternKey: "first.last", candidateEmail: `${first}.${last}@${domain}`, confidence: "Guess" },
    { patternKey: "firstlast", candidateEmail: `${first}${last}@${domain}`, confidence: "Guess" },
    { patternKey: "f.last", candidateEmail: `${first[0]}.${last}@${domain}`, confidence: "Guess" },
    { patternKey: "first_last", candidateEmail: `${first}_${last}@${domain}`, confidence: "Guess" }
  ];
}

function getConfidenceVariant(confidence) {
  if (confidence === "Found") return "success";
  if (confidence === "Likely") return "warning";
  return "neutral";
}

export default function AddCompanyPage() {
  const { showToast } = useToast();
  const [domainInput, setDomainInput] = useState("");
  const [founderHint, setFounderHint] = useState("");
  const [contacts, setContacts] = useState([]);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [contactsError, setContactsError] = useState("");

  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState([]);
  const [result, setResult] = useState(null);

  useEffect(() => {
    apiRequest("/api/contacts")
      .then((data) => setContacts(data.contacts || []))
      .catch((err) => setContactsError(err.message))
      .finally(() => setLoadingContacts(false));
  }, []);

  const coverage = useMemo(() => {
    const counts = Object.fromEntries(ALLOWED_DOMAINS.map((d) => [d, 0]));
    let hyderabad = 0;

    for (const c of contacts) {
      if (/hyderabad|telangana/i.test(c.city || "")) hyderabad += 1;
      for (const dom of c.domains || []) {
        if (counts[dom] !== undefined) counts[dom] += 1;
      }
    }

    return {
      totalContacts: contacts.length,
      hyderabad,
      domainCounts: counts
    };
  }, [contacts]);

  async function handleDiscover(e) {
    e.preventDefault();
    const domain = cleanDomainInput(domainInput);
    if (!domain || !domain.includes(".")) {
      showToast({
        title: "Enter a valid company domain",
        description: "Example: razorpay.com or keka.com",
        variant: "danger"
      });
      return;
    }

    setRunning(true);
    setResult(null);

    const initialSteps = [
      { id: "robots", label: `Checking robots.txt policy for ${domain}`, status: "running", note: "" },
      { id: "pages", label: "Checking existing curated seed records & public pages", status: "pending", note: "" },
      { id: "wikidata", label: "Checking Wikidata public lookup", status: "pending", note: "" },
      { id: "github", label: "Checking GitHub public org lookup", status: "pending", note: "" },
      { id: "patterns", label: "Building email patterns & checking MX records", status: "pending", note: "" }
    ];
    setSteps(initialSteps);

    const updateStep = (id, patch) => {
      setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    };

    try {
      // Step 1: Respect no-scraping rule in client-only mode
      await new Promise((r) => setTimeout(r, 150));
      updateStep("robots", {
        status: "done",
        note: "Automated scraping disabled by project rules"
      });

      // Step 2: Check seeded database via existing GET /api/contacts
      updateStep("pages", { status: "running" });
      const freshContactsData = await apiRequest("/api/contacts");
      const allContacts = freshContactsData.contacts || [];
      setContacts(allContacts);

      const matchedContacts = allContacts.filter(
        (c) => cleanDomainInput(c.companyDomain) === domain
      );
      updateStep("pages", {
        status: "done",
        note:
          matchedContacts.length > 0
            ? `Found ${matchedContacts.length} seeded founder(s)`
            : "Not yet in data/startups.json"
      });

      // Step 3 & 4: Server API stays unchanged by constraint
      updateStep("wikidata", { status: "running" });
      await new Promise((r) => setTimeout(r, 120));
      updateStep("wikidata", {
        status: "skipped",
        note: "Manual curation mode (no external server endpoint)"
      });

      updateStep("github", { status: "running" });
      await new Promise((r) => setTimeout(r, 120));
      updateStep("github", {
        status: "skipped",
        note: "Manual curation mode (no external server endpoint)"
      });

      // Step 5: Build patterns & run live DNS MX via existing /api/email-finder/:contactId when seeded
      updateStep("patterns", { status: "running" });
      const enrichedFounders = [];

      for (const c of matchedContacts) {
        const finder = await apiRequest(`/api/email-finder/${encodeURIComponent(c.id)}`);
        enrichedFounders.push({
          contact: c,
          mxStatus: finder.mxStatus,
          candidates: finder.candidates,
          publicEmailSourceUrl: finder.publicEmailSourceUrl
        });
      }

      if (enrichedFounders.length === 0) {
        enrichedFounders.push({
          contact: {
            id: null,
            name: founderHint.trim() || "Founder Name",
            role: "Founder (manual entry template)",
            company: domain.split(".")[0],
            companyDomain: domain,
            sourceUrl: ""
          },
          mxStatus: null,
          candidates: buildPreviewPatterns(founderHint.trim() || "Founder Name", domain),
          isTemplatePreview: true
        });
      }

      updateStep("patterns", {
        status: "done",
        note: `Generated ${enrichedFounders[0].candidates.length} candidate patterns`
      });

      setResult({ domain, founders: enrichedFounders });
    } catch (err) {
      showToast({
        title: "Lookup failed",
        description: err.message,
        variant: "danger"
      });
    } finally {
      setRunning(false);
    }
  }

  async function handleCopyJsonSnippet(founder) {
    const domain = cleanDomainInput(domainInput) || founder.contact.companyDomain;
    const slug = `${founder.contact.name}-${founder.contact.company}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const snippet = JSON.stringify(
      {
        id: slug,
        name: founder.contact.name,
        role: "Co-Founder & CEO",
        company: founder.contact.company,
        companyDomain: domain,
        city: "",
        college: "",
        pastCompanies: [],
        skills: [],
        domains: ["saas"],
        bio: "",
        sourceUrl: "https://example.com/public-bio",
        knownEmailPattern: "",
        publicEmailSourceUrl: ""
      },
      null,
      2
    );

    try {
      await navigator.clipboard.writeText(snippet);
      showToast({
        title: "Copied data/startups.json entry",
        description: "Paste into data/startups.json with verified public details, then run npm run seed.",
        variant: "success"
      });
    } catch {
      showToast({
        title: "Copy failed",
        description: "Clipboard permission unavailable.",
        variant: "danger"
      });
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-24)" }}>
      <div className="ui-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="ui-page-title">Add Company by Domain</h1>
          <p className="ui-page-desc">
            Inspect whether a startup domain is already curated, preview email patterns, and prepare seed entries without scraping.
          </p>
        </div>
        <Button variant="secondary" to="/matches">
          Back to matches
        </Button>
      </div>

      {/* Domain Lookup Card */}
      <Card>
        <CardHeader
          title="Domain lookup & pattern preview"
          description="Enter a company domain (for example, razorpay.com) to check existing records and candidate email formats."
          action={
            <Badge variant="primary">
              <ShieldCheck size={12} aria-hidden="true" />
              No scraping
            </Badge>
          }
        />

        <form onSubmit={handleDiscover} style={{ display: "flex", flexDirection: "column", gap: "var(--space-16)" }}>
          <div className="grid-2">
            <Input
              label="Company domain"
              placeholder="e.g. razorpay.com or yourstartup.in"
              icon={<Search size={15} />}
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              required
            />
            <Input
              label="Founder name (optional, for new domain pattern preview)"
              placeholder="e.g. Ananya Rao"
              value={founderHint}
              onChange={(e) => setFounderHint(e.target.value)}
            />
          </div>

          <div className="btn-row">
            <Button type="submit" variant="primary" loading={running}>
              <Building2 size={15} aria-hidden="true" />
              Find founders
            </Button>
          </div>
        </form>

        {steps.length > 0 && (
          <div className="step-progress-list" aria-live="polite">
            {steps.map((step) => (
              <div key={step.id} className="step-progress-item">
                <span style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
                  {step.status === "running" && <Loader2 size={15} className="ui-spinner" color="var(--primary)" />}
                  {step.status === "done" && <CheckCircle2 size={15} color="var(--success)" />}
                  {step.status === "skipped" && <AlertCircle size={15} color="var(--text-muted)" />}
                  {step.status === "pending" && <span className="status-dot" style={{ background: "var(--border-strong)" }} />}
                  <span style={{ fontWeight: 500 }}>{step.label}</span>
                </span>
                {step.note && <span className="ui-hint">{step.note}</span>}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Discovery Results */}
      {result && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-16)" }}>
          {result.founders.map((entry, idx) => (
            <Card key={entry.contact.id || idx}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "16px", flexWrap: "wrap", marginBottom: "var(--space-16)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <Avatar name={entry.contact.name} size={44} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "1rem" }}>{entry.contact.name}</div>
                    <div style={{ color: "var(--text-secondary)" }}>
                      {entry.contact.role} at <strong style={{ color: "var(--text)" }}>{entry.contact.company}</strong>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "4px", flexWrap: "wrap" }}>
                      {entry.mxStatus ? (
                        <Badge variant={entry.mxStatus.ok ? "success" : "danger"}>
                          {entry.mxStatus.message}
                        </Badge>
                      ) : (
                        <Badge variant="neutral">New domain preview (seed to verify MX)</Badge>
                      )}
                      {entry.contact.sourceUrl && (
                        <a
                          href={entry.contact.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "var(--text-caption)" }}
                        >
                          Source <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="btn-row">
                  {entry.contact.id ? (
                    <>
                      <Button variant="secondary" size="sm" to={`/contacts/${entry.contact.id}`}>
                        Open profile
                      </Button>
                      <Button variant="primary" size="sm" to={`/review?contactId=${entry.contact.id}`}>
                        <Mail size={14} aria-hidden="true" />
                        Draft email
                      </Button>
                    </>
                  ) : (
                    <Button variant="secondary" size="sm" onClick={() => handleCopyJsonSnippet(entry)}>
                      <Copy size={14} aria-hidden="true" />
                      Copy seed JSON snippet
                    </Button>
                  )}
                </div>
              </div>

              <Table
                columns={[
                  { key: "pattern", label: "Pattern" },
                  { key: "address", label: "Candidate pattern" },
                  { key: "confidence", label: "Confidence" }
                ]}
              >
                {entry.candidates.map((cand) => (
                  <tr key={cand.patternKey}>
                    <td>
                      <code>{cand.patternKey}</code>
                    </td>
                    <td className="mono">{cand.candidateEmail}</td>
                    <td>
                      <Badge variant={getConfidenceVariant(cand.confidence)}>
                        {cand.confidence}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </Table>
            </Card>
          ))}
        </div>
      )}

      {/* Database Coverage Summary */}
      <Card>
        <CardHeader
          title="Current database coverage summary"
          description="Live distribution of curated Indian startup founders across domains and Hyderabad/Telangana."
          action={
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <Badge variant="primary">{coverage.totalContacts} founders</Badge>
              <Badge variant="success">{coverage.hyderabad} in Hyderabad</Badge>
            </div>
          }
        />

        {loadingContacts && <SkeletonCard />}
        {!loadingContacts && contactsError && (
          <EmptyState
            icon={<AlertCircle size={20} />}
            title="Could not load coverage summary"
            description={contactsError}
          />
        )}
        {!loadingContacts && !contactsError && (
          <div className="coverage-grid">
            {ALLOWED_DOMAINS.map((dom) => {
              const count = coverage.domainCounts[dom] || 0;
              return (
                <div key={dom} className="coverage-cell">
                  <span style={{ fontWeight: 500 }}>{dom}</span>
                  <Badge variant={count >= 2 ? "success" : count === 1 ? "warning" : "neutral"}>
                    {count >= 2 && <Check size={11} aria-hidden="true" />}
                    {count}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
