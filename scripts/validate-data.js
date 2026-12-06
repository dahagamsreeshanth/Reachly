const fs = require("fs");
const path = require("path");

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

const ALLOWED_EMAIL_PATTERNS = ["first", "first.last", "firstlast", "f.last", "first_last", ""];

const REQUIRED_CONTACT_FIELDS = [
  "id",
  "name",
  "role",
  "company",
  "companyDomain",
  "city",
  "domains",
  "bio",
  "sourceUrl",
  "whyInteresting"
];

const REQUIRED_STARTUP_FIELDS = ["name", "domain", "sector", "city", "whyInteresting"];

/**
 * Recursively walks a JSON value to catch any "@" characters outside knownEmailPattern.
 */
function findUnexpectedAtSymbols(value, currentPath, hits) {
  if (typeof value === "string") {
    const isKnownPatternField = currentPath.endsWith(".knownEmailPattern");
    if (!isKnownPatternField && value.includes("@")) {
      hits.push(`${currentPath}: "${value}"`);
    }
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, idx) => findUnexpectedAtSymbols(item, `${currentPath}[${idx}]`, hits));
    return;
  }

  if (value && typeof value === "object") {
    for (const [key, val] of Object.entries(value)) {
      findUnexpectedAtSymbols(val, `${currentPath}.${key}`, hits);
    }
  }
}

function validateData() {
  const filePath = path.resolve(__dirname, "../data/startups.json");
  const raw = fs.readFileSync(filePath, "utf-8");
  const data = JSON.parse(raw);

  const contacts = Array.isArray(data.contacts) ? data.contacts : [];
  const startups = Array.isArray(data.startups) ? data.startups : [];

  const errors = [];
  const seenIds = new Set();
  const seenStartupDomains = new Set();
  const domainCounts = Object.fromEntries(ALLOWED_DOMAINS.map((d) => [d, 0]));
  const gapContacts = [];

  for (const [idx, startup] of startups.entries()) {
    for (const field of REQUIRED_STARTUP_FIELDS) {
      if (!startup[field] || !String(startup[field]).trim()) {
        errors.push(`startups[${idx}] (${startup.name || "unnamed"}) missing '${field}'`);
      }
    }
    const domainKey = String(startup.domain || "").trim().toLowerCase();
    if (domainKey) {
      if (seenStartupDomains.has(domainKey)) {
        errors.push(`Duplicate startup domain: ${domainKey}`);
      }
      seenStartupDomains.add(domainKey);
    }
  }

  for (const [idx, contact] of contacts.entries()) {
    const label = contact.id || `contacts[${idx}]`;

    for (const field of REQUIRED_CONTACT_FIELDS) {
      const val = contact[field];
      const missing = Array.isArray(val) ? val.length === 0 : !val || !String(val).trim();
      if (missing) {
        errors.push(`${label} missing required field '${field}'`);
      }
    }

    if (contact.id) {
      if (seenIds.has(contact.id)) {
        errors.push(`Duplicate contact id: ${contact.id}`);
      }
      seenIds.add(contact.id);
    }

    if (Array.isArray(contact.domains)) {
      for (const dom of contact.domains) {
        if (!ALLOWED_DOMAINS.includes(dom)) {
          errors.push(`${label} has invalid domain label '${dom}'`);
        } else {
          domainCounts[dom] += 1;
        }
      }
    }

    const urlsToCheck = [
      ["sourceUrl", contact.sourceUrl],
      ["publicEmailSourceUrl", contact.publicEmailSourceUrl],
      ...(Array.isArray(contact.extraSourceUrls)
        ? contact.extraSourceUrls.map((u, i) => [`extraSourceUrls[${i}]`, u])
        : [])
    ];

    for (const [urlField, urlVal] of urlsToCheck) {
      if (urlVal && !String(urlVal).startsWith("https://")) {
        errors.push(`${label} ${urlField} must start with https:// (got '${urlVal}')`);
      }
    }

    if (
      contact.knownEmailPattern !== undefined &&
      !ALLOWED_EMAIL_PATTERNS.includes(contact.knownEmailPattern)
    ) {
      errors.push(`${label} has invalid knownEmailPattern '${contact.knownEmailPattern}'`);
    }

    const missingOptional = [];
    if (!contact.college || !String(contact.college).trim()) missingOptional.push("college");
    if (!Array.isArray(contact.pastCompanies) || contact.pastCompanies.length === 0) {
      missingOptional.push("pastCompanies");
    }
    if (!contact.sourceUrl || !String(contact.sourceUrl).trim()) missingOptional.push("sourceUrl");

    if (missingOptional.length > 0) {
      gapContacts.push({ id: label, name: contact.name, missing: missingOptional });
    }
  }

  const atHits = [];
  findUnexpectedAtSymbols(data, "root", atHits);
  for (const hit of atHits) {
    errors.push(`Unexpected '@' character at ${hit}`);
  }

  const hyderabadCount = contacts.filter((c) =>
    /hyderabad|telangana/i.test(String(c.city || ""))
  ).length;

  console.log("=== Validation Summary ===");
  console.log(`Startups: ${startups.length}`);
  console.log(`Contacts: ${contacts.length}`);
  console.log(`Hyderabad/Telangana contacts: ${hyderabadCount}`);
  console.log("\nCounts per domain:");
  for (const [domain, count] of Object.entries(domainCounts)) {
    console.log(`  ${domain}: ${count}`);
  }

  console.log("\nContacts with empty college, pastCompanies, or sourceUrl:");
  if (gapContacts.length === 0) {
    console.log("  None");
  } else {
    for (const g of gapContacts) {
      console.log(`  - ${g.id} (${g.name}): empty [${g.missing.join(", ")}]`);
    }
  }

  if (errors.length > 0) {
    console.error("\nVALIDATION FAILED:");
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log("\nValidation PASSED with 0 errors.");
}

validateData();
