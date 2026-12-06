import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Briefcase,
  Building2,
  Check,
  Code2,
  GraduationCap,
  Mail,
  MapPin,
  Sparkles,
  Tag,
  UserCheck
} from "lucide-react";
import { apiRequest } from "../api";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CircularMeter,
  EmptyState,
  Select,
  SkeletonCard
} from "../components/ui";

function getReasonIcon(reason) {
  if (reason.startsWith("You both studied at")) return <GraduationCap size={14} />;
  if (reason.startsWith("You both worked at")) return <Briefcase size={14} />;
  if (reason.startsWith("Shared skill:")) return <Code2 size={14} />;
  if (reason.startsWith("Shared domain/interest:")) return <Tag size={14} />;
  if (reason.startsWith("You are both based in")) return <MapPin size={14} />;
  return <Check size={14} />;
}

function formatShortReason(reason) {
  if (reason.startsWith("You both studied at ")) {
    return `Same college (${reason.replace("You both studied at ", "")})`;
  }
  if (reason.startsWith("You both worked at ")) {
    return `Both worked at ${reason.replace("You both worked at ", "")}`;
  }
  if (reason.startsWith("Shared domain/interest: ")) {
    return `Both ${reason.replace("Shared domain/interest: ", "")}`;
  }
  return reason;
}

export default function MatchesPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [result, setResult] = useState({ hasProfile: false, totalContacts: 0, matches: [] });

  const [selectedDomain, setSelectedDomain] = useState("all");
  const [selectedCity, setSelectedCity] = useState("all");
  const [sortBy, setSortBy] = useState("score");

  function fetchMatches() {
    setLoading(true);
    setError("");
    apiRequest("/api/matches")
      .then((data) => setResult(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    fetchMatches();
  }, []);

  const availableDomains = useMemo(() => {
    const set = new Set();
    for (const m of result.matches || []) {
      for (const d of m.domains || []) set.add(d);
    }
    return Array.from(set).sort();
  }, [result.matches]);

  const availableCities = useMemo(() => {
    const set = new Set();
    for (const m of result.matches || []) {
      if (m.city) set.add(m.city);
    }
    return Array.from(set).sort();
  }, [result.matches]);

  const maxScore = useMemo(() => {
    if (!result.matches || result.matches.length === 0) return 10;
    return Math.max(10, ...result.matches.map((m) => m.score || 0));
  }, [result.matches]);

  const filteredMatches = useMemo(() => {
    const list = (result.matches || []).filter((m) => {
      const domainOk = selectedDomain === "all" || (m.domains || []).includes(selectedDomain);
      const cityOk = selectedCity === "all" || m.city === selectedCity;
      return domainOk && cityOk;
    });

    if (sortBy === "company") {
      return [...list].sort((a, b) => (a.company || "").localeCompare(b.company || ""));
    }
    return list;
  }, [result.matches, selectedDomain, selectedCity, sortBy]);

  const totalMatches = result.matches?.length || 0;
  const countLabel = `${filteredMatches.length} ${filteredMatches.length === 1 ? "match" : "matches"}`;

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">
            Ranked Matches {!loading && result.hasProfile ? `(${countLabel})` : ""}
          </h1>
          <p className="ui-page-desc">
            Founders ranked by shared college, past companies, skills, domains, and city.
          </p>
        </div>
        <div className="btn-row">
          <Button variant="secondary" to="/">
            Edit profile
          </Button>
          <Button variant="primary" to="/add-company">
            <Building2 size={15} aria-hidden="true" />
            Add company
          </Button>
        </div>
      </div>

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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <div>
              <strong style={{ color: "var(--danger)" }}>Could not load matches</strong>
              <p style={{ margin: "4px 0 0", color: "var(--text-secondary)" }}>{error}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={fetchMatches}>
              Retry
            </Button>
          </div>
        </Card>
      )}

      {!loading && !error && !result.hasProfile && (
        <EmptyState
          icon={<UserCheck size={20} />}
          title="Save your background first"
          description="Add your education, past companies, skills, and startup interests on the Profile screen to rank founders."
          action={
            <Button variant="primary" to="/">
              Go to Profile
            </Button>
          }
        />
      )}

      {!loading && !error && result.hasProfile && totalMatches === 0 && (
        <EmptyState
          icon={<Sparkles size={20} />}
          title="Few matches in the current database for your profile"
          description={`None of the ${result.totalContacts} contacts overlapped with your saved profile yet. Add more companies or update your skills and interests.`}
          action={
            <>
              <Button variant="primary" to="/add-company">
                Add companies
              </Button>
              <Button variant="secondary" to="/">
                Update profile
              </Button>
            </>
          }
        />
      )}

      {!loading && !error && totalMatches > 0 && (
        <>
          <Card compact className="matches-toolbar">
            <div className="matches-filter-row">
              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                <span className="ui-hint" style={{ marginRight: "4px", fontWeight: 500 }}>
                  Domain:
                </span>
                <button
                  type="button"
                  className={`filter-chip ${selectedDomain === "all" ? "active" : ""}`}
                  onClick={() => setSelectedDomain("all")}
                >
                  All
                </button>
                {availableDomains.map((dom) => (
                  <button
                    key={dom}
                    type="button"
                    className={`filter-chip ${selectedDomain === dom ? "active" : ""}`}
                    onClick={() => setSelectedDomain(dom)}
                  >
                    {dom}
                  </button>
                ))}
              </div>

              <div style={{ minWidth: "180px" }}>
                <Select
                  aria-label="Sort matches"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  options={[
                    { value: "score", label: "Sort: Best match" },
                    { value: "company", label: "Sort: Company A–Z" }
                  ]}
                />
              </div>
            </div>

            {availableCities.length > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                <span className="ui-hint" style={{ marginRight: "4px", fontWeight: 500 }}>
                  City:
                </span>
                <button
                  type="button"
                  className={`filter-chip ${selectedCity === "all" ? "active" : ""}`}
                  onClick={() => setSelectedCity("all")}
                >
                  All cities
                </button>
                {availableCities.map((city) => (
                  <button
                    key={city}
                    type="button"
                    className={`filter-chip ${selectedCity === city ? "active" : ""}`}
                    onClick={() => setSelectedCity(city)}
                  >
                    {city}
                  </button>
                ))}
              </div>
            )}
          </Card>

          {filteredMatches.length === 0 ? (
            <EmptyState
              icon={<Sparkles size={20} />}
              title="No matches for these filters"
              description="Clear the domain or city filter to see all ranked founders."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSelectedDomain("all");
                    setSelectedCity("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="matches-grid">
              {filteredMatches.map((match) => (
                <Card
                  key={match.id}
                  interactive
                  onClick={() => navigate(`/contacts/${match.id}`)}
                  style={{ display: "flex", flexDirection: "column", gap: "var(--space-16)" }}
                >
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
                      <Avatar name={match.name} size={42} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: "1.125rem", color: "var(--text)" }}>
                          {match.name}
                        </div>
                        <div style={{ fontSize: "var(--text-body)", color: "var(--text-secondary)" }}>
                          {match.role} at <strong style={{ color: "var(--text)" }}>{match.company}</strong>
                        </div>
                        {match.city && (
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "4px", marginTop: "2px", fontSize: "var(--text-caption)", color: "var(--text-muted)" }}>
                            <MapPin size={13} aria-hidden="true" />
                            <span>{match.city}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <CircularMeter value={match.score} max={maxScore} size={46} />
                  </div>

                  {match.domains?.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {match.domains.map((dom) => (
                        <Badge key={dom} variant="neutral">
                          {dom}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div style={{ display: "flex", flexDirection: "column", gap: "6px", flex: 1 }}>
                    {(match.reasons || []).slice(0, 2).map((reason, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          fontSize: "0.9375rem",
                          color: "var(--text-secondary)"
                        }}
                      >
                        <span style={{ color: "var(--primary)", display: "inline-flex", flexShrink: 0 }} aria-hidden="true">
                          {getReasonIcon(reason)}
                        </span>
                        <span>{formatShortReason(reason)}</span>
                      </div>
                    ))}
                    {match.reasons?.length > 2 && (
                      <div style={{ fontSize: "var(--text-caption)", color: "var(--text-muted)" }}>
                        +{match.reasons.length - 2} more shared{" "}
                        {match.reasons.length - 2 === 1 ? "signal" : "signals"}
                      </div>
                    )}
                  </div>

                  <div
                    className="btn-row"
                    style={{ paddingTop: "8px", borderTop: "1px solid var(--border)" }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button variant="secondary" size="sm" to={`/contacts/${match.id}`}>
                      View profile
                    </Button>
                    <Button variant="primary" size="sm" to={`/review?contactId=${match.id}`}>
                      <Mail size={14} aria-hidden="true" />
                      Draft email
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {totalMatches <= 2 && (
            <div style={{ marginTop: "var(--space-24)" }}>
              <EmptyState
                icon={<Building2 size={20} />}
                title="Few matches in the current database for your profile"
                description="Want more founders in your target domains? Add more startups to broaden your matches."
                action={
                  <Button variant="primary" to="/add-company">
                    Add companies
                  </Button>
                }
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
