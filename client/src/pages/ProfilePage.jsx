import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Briefcase,
  Code2,
  FileText,
  GraduationCap,
  Plus,
  Sparkles,
  Tag,
  UploadCloud,
  X
} from "lucide-react";
import { apiRequest } from "../api";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Input,
  Skeleton,
  SkeletonCard,
  Tabs,
  Textarea,
  useToast
} from "../components/ui";

const SUGGESTED_INTERESTS = [
  "fintech",
  "saas",
  "ai",
  "devtools",
  "edtech",
  "healthtech",
  "ecommerce",
  "logistics",
  "climate",
  "hrtech",
  "gaming",
  "consumer"
];

const EMPTY_FORM = {
  name: "",
  college: "",
  degree: "",
  gradYear: "",
  city: "",
  pastCompanies: [],
  skills: [],
  interests: [],
  rawText: ""
};

function normalizeProfile(profile) {
  if (!profile) return EMPTY_FORM;
  return {
    name: profile.name || "",
    college: profile.college || "",
    degree: profile.degree || "",
    gradYear: profile.gradYear || "",
    city: profile.city || "",
    pastCompanies: Array.isArray(profile.pastCompanies) ? profile.pastCompanies : [],
    skills: Array.isArray(profile.skills) ? profile.skills : [],
    interests: Array.isArray(profile.interests) ? profile.interests : [],
    rawText: profile.rawText || ""
  };
}

function formatFileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function ChipGroup({
  title,
  icon,
  items,
  onAdd,
  onRemove,
  placeholder,
  suggestions = []
}) {
  const [draft, setDraft] = useState("");

  function commit() {
    const clean = draft.trim();
    if (!clean) return;
    if (!items.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      onAdd(clean);
    }
    setDraft("");
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commit();
    }
  }

  const unusedSuggestions = suggestions.filter(
    (s) => !items.some((item) => item.toLowerCase() === s.toLowerCase())
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600, fontSize: "1rem" }}>
        <span style={{ color: "var(--primary)", display: "inline-flex" }} aria-hidden="true">
          {icon}
        </span>
        <span>{title}</span>
      </div>

      <div className="chip-list">
        {items.length > 0 ? (
          items.map((item) => (
            <span key={item} className="ui-chip">
              <span>{item}</span>
              <button
                type="button"
                className="ui-chip-remove"
                aria-label={`Remove ${item}`}
                onClick={() => onRemove(item)}
              >
                <X size={12} />
              </button>
            </span>
          ))
        ) : (
          <span className="ui-hint">None added yet</span>
        )}
      </div>

      <div style={{ display: "flex", gap: "8px" }}>
        <div style={{ flex: 1 }}>
          <Input
            aria-label={`Add ${title}`}
            placeholder={placeholder}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
          />
        </div>
        <Button variant="secondary" type="button" onClick={commit}>
          <Plus size={14} aria-hidden="true" />
          Add
        </Button>
      </div>

      {unusedSuggestions.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" }}>
          <span className="ui-hint">Quick add:</span>
          {unusedSuggestions.slice(0, 6).map((s) => (
            <button
              key={s}
              type="button"
              className="filter-chip"
              onClick={() => onAdd(s)}
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [inputTab, setInputTab] = useState("upload");
  const [pasteText, setPasteText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/profile")
      .then((data) => {
        if (data.profile) {
          setForm(normalizeProfile(data.profile));
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoadingProfile(false));
  }, []);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function addChip(field, value) {
    setForm((prev) => ({
      ...prev,
      [field]: [...prev[field], value]
    }));
  }

  function removeChip(field, value) {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].filter((item) => item !== value)
    }));
  }

  async function parsePdfFile(file) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files are supported for CV upload.");
      return;
    }

    setError("");
    setParsing(true);

    try {
      const formData = new FormData();
      formData.append("cv", file);

      const data = await apiRequest("/api/profile/parse", {
        method: "POST",
        body: formData
      });

      const next = normalizeProfile(data.extracted);
      setForm(next);
      showToast({
        title: "Facts extracted from PDF",
        description: `Read ${next.rawText.length} characters from ${file.name}. Review and edit on the right.`,
        variant: "success"
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setParsing(false);
    }
  }

  function handleFileSelect(file) {
    if (!file) return;
    setSelectedFile(file);
    parsePdfFile(file);
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileSelect(file);
  }

  function handleRemoveFile() {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleTextParse() {
    if (!pasteText.trim()) {
      setError("Paste some CV or background text first.");
      return;
    }

    setError("");
    setParsing(true);

    try {
      const data = await apiRequest("/api/profile/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: pasteText })
      });

      const next = normalizeProfile(data.extracted);
      setForm(next);
      showToast({
        title: "Facts extracted from text",
        description: "Review your chips on the right, then click Save and find matches.",
        variant: "success"
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setParsing(false);
    }
  }

  const hasMinimumFields = Boolean(
    form.name.trim() &&
      (form.college.trim() ||
        form.city.trim() ||
        form.pastCompanies.length > 0 ||
        form.skills.length > 0 ||
        form.interests.length > 0)
  );

  async function handleSaveAndFindMatches(e) {
    e.preventDefault();
    if (!hasMinimumFields) {
      setError("Enter your name and at least one background detail (college, city, company, skill, or interest).");
      return;
    }

    setError("");
    setSaving(true);

    try {
      const data = await apiRequest("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });

      setForm(normalizeProfile(data.profile));
      showToast({
        title: "Profile saved",
        description: "Ranking startup founders for your background...",
        variant: "success"
      });
      navigate("/matches");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Your Background & Profile</h1>
          <p className="ui-page-desc">
            Upload your CV or paste resume text — we extract facts locally without an LLM so you stay in control.
          </p>
        </div>
        <Button variant="secondary" to="/matches">
          View matches
        </Button>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      <div className="profile-grid">
        {/* Left Column: CV Drop Zone + Paste Text */}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-16)" }}>
          <Card>
            <CardHeader
              title="Import CV or background"
              description="Parsed deterministically using pdf-parse, regex, and a skills dictionary."
            />

            <div style={{ marginBottom: "var(--space-16)" }}>
              <Tabs
                activeTab={inputTab}
                onChange={setInputTab}
                ariaLabel="CV input method"
                tabs={[
                  { id: "upload", label: "Upload PDF", icon: <UploadCloud size={14} /> },
                  { id: "paste", label: "Paste text", icon: <FileText size={14} /> }
                ]}
              />
            </div>

            {inputTab === "upload" && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  style={{ display: "none" }}
                  onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                />

                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Upload CV PDF via click or drag and drop"
                  className={`dropzone ${isDragging ? "is-dragging" : ""}`}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                >
                  <div className="dropzone-icon" aria-hidden="true">
                    <UploadCloud size={20} />
                  </div>
                  <div style={{ fontWeight: 600 }}>
                    {isDragging ? "Drop PDF here" : "Click to choose a PDF or drag & drop"}
                  </div>
                  <div className="ui-hint">PDF up to 5 MB • Auto-extracts immediately</div>
                </div>

                {selectedFile && (
                  <div className="file-pill">
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                      <FileText size={16} color="var(--primary)" aria-hidden="true" />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {selectedFile.name}
                        </div>
                        <div className="ui-hint">{formatFileSize(selectedFile.size)}</div>
                      </div>
                    </div>
                    <div className="btn-row">
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={parsing}
                        onClick={() => parsePdfFile(selectedFile)}
                      >
                        Re-extract
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Remove selected file"
                        onClick={handleRemoveFile}
                      >
                        <X size={14} />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {inputTab === "paste" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-12)" }}>
                <Textarea
                  label="Resume or bio text"
                  placeholder="Paste your education, internships/companies, technical skills, city, and startup interests..."
                  style={{ minHeight: "160px" }}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                />
                <Button variant="secondary" loading={parsing} onClick={handleTextParse}>
                  <Sparkles size={15} aria-hidden="true" />
                  Extract facts from text
                </Button>
              </div>
            )}

            {parsing && (
              <div style={{ marginTop: "var(--space-16)", display: "flex", flexDirection: "column", gap: "8px" }}>
                <Skeleton width="60%" height="14px" />
                <Skeleton width="90%" height="12px" />
                <Skeleton width="75%" height="12px" />
              </div>
            )}
          </Card>

          {form.rawText && (
            <Card compact>
              <details>
                <summary className="ui-label" style={{ cursor: "pointer" }}>
                  Extracted raw CV text ({form.rawText.length} chars)
                </summary>
                <div style={{ marginTop: "var(--space-12)" }}>
                  <Textarea
                    aria-label="Extracted raw CV text"
                    value={form.rawText}
                    onChange={(e) => updateField("rawText", e.target.value)}
                    style={{ minHeight: "120px" }}
                  />
                </div>
              </details>
            </Card>
          )}
        </div>

        {/* Right Column: Extracted Facts Grouped as Editable Fields & Chips */}
        {loadingProfile ? (
          <SkeletonCard />
        ) : (
          <Card>
            <form onSubmit={handleSaveAndFindMatches} style={{ display: "flex", flexDirection: "column", gap: "var(--space-24)" }}>
              <CardHeader
                title="Extracted facts"
                description="Edit any field or chip below before matching with startup founders."
                action={<Badge variant={hasMinimumFields ? "success" : "neutral"}>{hasMinimumFields ? "Ready to match" : "Needs details"}</Badge>}
              />

              {/* Identity & Education */}
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-12)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600, fontSize: "1rem" }}>
                  <GraduationCap size={16} color="var(--primary)" aria-hidden="true" />
                  <span>Identity & Education</span>
                </div>

                <div className="grid-2">
                  <Input
                    label="Full name"
                    value={form.name}
                    onChange={(e) => updateField("name", e.target.value)}
                    placeholder="e.g. Riya Sharma"
                  />
                  <Input
                    label="City"
                    value={form.city}
                    onChange={(e) => updateField("city", e.target.value)}
                    placeholder="e.g. Bengaluru or Hyderabad"
                  />
                </div>

                <div className="grid-2">
                  <Input
                    label="College / University"
                    value={form.college}
                    onChange={(e) => updateField("college", e.target.value)}
                    placeholder="e.g. IIT Bombay"
                  />
                  <div className="grid-2">
                    <Input
                      label="Degree"
                      value={form.degree}
                      onChange={(e) => updateField("degree", e.target.value)}
                      placeholder="B.Tech"
                    />
                    <Input
                      label="Grad year"
                      value={form.gradYear}
                      onChange={(e) => updateField("gradYear", e.target.value)}
                      placeholder="2026"
                    />
                  </div>
                </div>
              </div>

              <ChipGroup
                title="Companies & Internships"
                icon={<Briefcase size={16} />}
                items={form.pastCompanies}
                onAdd={(val) => addChip("pastCompanies", val)}
                onRemove={(val) => removeChip("pastCompanies", val)}
                placeholder="Type a company name and press Enter..."
              />

              <ChipGroup
                title="Skills"
                icon={<Code2 size={16} />}
                items={form.skills}
                onAdd={(val) => addChip("skills", val)}
                onRemove={(val) => removeChip("skills", val)}
                placeholder="e.g. React, Node.js, Python..."
              />

              <ChipGroup
                title="Interests & Domains"
                icon={<Tag size={16} />}
                items={form.interests}
                onAdd={(val) => addChip("interests", val)}
                onRemove={(val) => removeChip("interests", val)}
                placeholder="e.g. fintech, saas, ai..."
                suggestions={SUGGESTED_INTERESTS}
              />

              <div
                style={{
                  paddingTop: "var(--space-16)",
                  borderTop: "1px solid var(--border)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  flexWrap: "wrap"
                }}
              >
                <span className="ui-hint">
                  {hasMinimumFields
                    ? "All set — saves profile and ranks matching founders."
                    : "Add your name plus at least one college, city, company, skill, or interest."}
                </span>

                <div className="btn-row">
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={() => {
                      setForm(EMPTY_FORM);
                      handleRemoveFile();
                    }}
                  >
                    Clear
                  </Button>
                  <Button
                    variant="primary"
                    type="submit"
                    loading={saving}
                    disabled={!hasMinimumFields}
                  >
                    <Sparkles size={15} aria-hidden="true" />
                    Save and find matches
                  </Button>
                </div>
              </div>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
