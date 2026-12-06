const test = require("node:test");
const assert = require("node:assert/strict");

const { extractProfileFromText } = require("../services/cvParser");
const { MATCH_WEIGHTS, scoreContact, rankContacts } = require("../services/matcher");
const {
  buildCandidates,
  findEmailPatterns,
  verifyEmailViaSmtpDisabled
} = require("../services/emailFinder");
const { buildTemplateDraft, generateEmailDraft } = require("../services/emailDrafter");
const { sendTestEmail } = require("../services/mailer");
const { normalizeStringArray } = require("../utils/validators");

test("cvParser extracts name, education, companies, skills, interests, and city without LLM", () => {
  const sampleCv = [
    "Riya Sharma",
    "Bangalore, India",
    "Education",
    "B.Tech in Computer Science, Placeholder Institute of Technology Delhi (2026)",
    "Experience",
    "Software Intern at Placeholder FinCorp",
    "Skills: Node.js, React, MongoDB, C++",
    "Interests: fintech, saas"
  ].join("\n");

  const extracted = extractProfileFromText(sampleCv);

  assert.equal(extracted.name, "Riya Sharma");
  assert.equal(extracted.city, "Bengaluru");
  assert.equal(extracted.degree, "B.Tech");
  assert.equal(extracted.gradYear, "2026");
  assert.match(extracted.college, /Placeholder Institute of Technology Delhi/);
  assert.ok(extracted.pastCompanies.includes("Placeholder FinCorp"));
  assert.ok(extracted.skills.includes("Node.js"));
  assert.ok(extracted.skills.includes("React"));
  assert.ok(extracted.skills.includes("C++"));
  assert.ok(!extracted.skills.includes("Go")); // "Go" must not false-match inside "MongoDB"
  assert.ok(extracted.interests.includes("fintech"));
  assert.ok(extracted.interests.includes("saas"));
});

test("matcher computes exact weighted overlaps, drops zeros, and handles missing fields", () => {
  const profile = {
    college: "IIT Delhi",
    pastCompanies: ["FinCorp"],
    skills: ["Node.js", "React"],
    interests: ["fintech"],
    city: "Bengaluru"
  };

  const strongContact = {
    id: "c1",
    name: "Aarav",
    college: "iit delhi",
    pastCompanies: ["FinCorp"],
    skills: ["React", "Go"],
    domains: ["fintech"],
    city: "Bengaluru"
  };

  const zeroContact = {
    id: "c2",
    name: "Zero",
    college: "",
    pastCompanies: [],
    skills: null,
    domains: undefined,
    city: "Pune"
  };

  const scored = scoreContact(profile, strongContact);
  const expectedScore =
    MATCH_WEIGHTS.sameCollege +
    MATCH_WEIGHTS.sharedPastCompany +
    MATCH_WEIGHTS.skillOverlap +
    MATCH_WEIGHTS.domainOverlap +
    MATCH_WEIGHTS.sameCity;

  assert.equal(scored.score, expectedScore); // 3 + 3 + 2 + 2 + 1 = 11
  assert.equal(scored.reasons.length, 5);

  const ranked = rankContacts(profile, [zeroContact, strongContact]);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].contact.id, "c1");
});

test("emailFinder prioritizes knownEmailPattern, applies Found/Likely/Guess, and downgrades on MX failure", async () => {
  const contactWithPublicSource = {
    id: "c1",
    name: "Aarav Placeholder",
    companyDomain: "example.com",
    knownEmailPattern: "first.last",
    publicEmailSourceUrl: "https://example.com/team"
  };

  const contactWithKnownOnly = {
    id: "c2",
    name: "Diya Placeholder",
    companyDomain: "example.com",
    knownEmailPattern: "first"
  };

  // When MX passes: knownEmailPattern comes first and gets Found (with sourceUrl) or Likely (without)
  const foundBuilt = buildCandidates(contactWithPublicSource, true);
  assert.equal(foundBuilt.candidates[0].patternKey, "first.last");
  assert.equal(foundBuilt.candidates[0].candidateEmail, "aarav.placeholder@example.com");
  assert.equal(foundBuilt.candidates[0].confidence, "Found");
  assert.equal(foundBuilt.candidates[1].confidence, "Guess");

  const likelyBuilt = buildCandidates(contactWithKnownOnly, true);
  assert.equal(likelyBuilt.candidates[0].patternKey, "first");
  assert.equal(likelyBuilt.candidates[0].confidence, "Likely");

  // When MX fails: all candidates are downgraded to Guess
  const mxFailedBuilt = buildCandidates(contactWithPublicSource, false);
  assert.ok(mxFailedBuilt.candidates.every((c) => c.confidence === "Guess"));

  // Real DNS check on reserved .invalid domain must report "Domain does not accept email"
  const invalidDomainResult = await findEmailPatterns({
    id: "c3",
    name: "Test User",
    companyDomain: "nonexistent.invalid",
    knownEmailPattern: "first",
    publicEmailSourceUrl: "https://example.com/team"
  });
  assert.equal(invalidDomainResult.mxStatus.ok, false);
  assert.equal(invalidDomainResult.mxStatus.message, "Domain does not accept email");
  assert.ok(invalidDomainResult.candidates.every((c) => c.confidence === "Guess"));

  // SMTP verification stub must stay disabled
  await assert.rejects(() => verifyEmailViaSmtpDisabled("test@example.com"), /disabled by design/);
});

test("emailDrafter stays under 120 words and handles empty reasons gracefully", async () => {
  const profile = { name: "Riya Sharma" };
  const contact = { name: "Aarav Placeholder", company: "Placeholder PayTech" };

  const draft = await generateEmailDraft(profile, contact, [
    "You both studied at Placeholder Institute"
  ]);
  assert.equal(draft.polishedWithLlm, false);
  assert.match(draft.body, /Placeholder Institute/);
  assert.match(draft.body, /15-minute chat/);
  assert.ok(draft.body.split(/\s+/).length <= 120);

  const neutralDraft = buildTemplateDraft(profile, contact, []);
  assert.match(neutralDraft.body, /Placeholder PayTech/);
  assert.ok(neutralDraft.body.split(/\s+/).length <= 120);
});

test("mailer rejects sending when TEST_RECIPIENT is not configured", async () => {
  const env = require("../utils/env");
  const originalRecipient = env.testRecipient;
  env.testRecipient = "";

  try {
    await assert.rejects(
      () => sendTestEmail({ subject: "Test", body: "Hello" }),
      /TEST_RECIPIENT is not configured/
    );
  } finally {
    env.testRecipient = originalRecipient;
  }
});

test("validators deduplicate case-insensitively", () => {
  assert.deepEqual(normalizeStringArray("React, react, Node.js, , SQL"), [
    "React",
    "Node.js",
    "SQL"
  ]);
});
