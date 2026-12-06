const dns = require("dns").promises;

const DEFAULT_PATTERN_ORDER = ["first", "first.last", "firstlast", "f.last", "first_last"];

const PATTERN_LABELS = {
  first: "first@",
  "first.last": "first.last@",
  firstlast: "firstlast@",
  "f.last": "f.last@",
  first_last: "first_last@"
};

/**
 * Extracts clean lowercase alphabetic first and last name tokens from a contact's full name.
 * Strips titles or punctuation so generated local-parts stay valid.
 */
function parseNameTokens(fullName) {
  const cleaned = String(fullName || "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .trim();

  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { first: "founder", last: "" };
  }
  if (parts.length === 1) {
    return { first: parts[0], last: "" };
  }

  return {
    first: parts[0],
    last: parts[parts.length - 1]
  };
}

/**
 * Builds the local-part string for a given pattern key.
 */
function buildLocalPart(patternKey, first, last) {
  if (!last) {
    return first;
  }

  switch (patternKey) {
    case "first":
      return first;
    case "first.last":
      return `${first}.${last}`;
    case "firstlast":
      return `${first}${last}`;
    case "f.last":
      return `${first[0]}.${last}`;
    case "first_last":
      return `${first}_${last}`;
    default:
      return `${first}.${last}`;
  }
}

/**
 * Checks whether a domain has valid MX records using Node's built-in dns module.
 * Uses a short timeout so unreachable DNS servers do not stall the API.
 */
async function checkDomainMx(domain) {
  const cleanDomain = String(domain || "").trim().toLowerCase();
  if (!cleanDomain || !cleanDomain.includes(".")) {
    return {
      ok: false,
      message: "Domain does not accept email",
      records: []
    };
  }

  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("DNS MX lookup timed out")), 4000)
    );

    const records = await Promise.race([dns.resolveMx(cleanDomain), timeoutPromise]);

    // Filter out RFC 7505 "null MX" records (exchange "." or empty) which explicitly reject mail.
    const validRecords = (Array.isArray(records) ? records : []).filter(
      (rec) => rec && rec.exchange && rec.exchange !== "."
    );

    if (validRecords.length === 0) {
      return {
        ok: false,
        message: "Domain does not accept email",
        records: []
      };
    }

    const sorted = validRecords.sort((a, b) => a.priority - b.priority);
    return {
      ok: true,
      message: "Domain accepts email (MX verified)",
      records: sorted.map((r) => ({ exchange: r.exchange, priority: r.priority }))
    };
  } catch (_err) {
    return {
      ok: false,
      message: "Domain does not accept email",
      records: []
    };
  }
}

/**
 * Pure helper that builds ordered candidate email patterns and assigns confidence badges
 * given the contact metadata and whether the domain's MX check passed.
 */
function buildCandidates(contact, mxOk) {
  const domain = String(contact.companyDomain || "").trim().toLowerCase();
  const { first, last } = parseNameTokens(contact.name);

  const knownPattern = DEFAULT_PATTERN_ORDER.includes(contact.knownEmailPattern)
    ? contact.knownEmailPattern
    : "";
  const publicEmailSourceUrl = String(contact.publicEmailSourceUrl || "").trim();

  // If the user recorded a knownEmailPattern on this contact, place it first in the list.
  const orderedPatterns = knownPattern
    ? [knownPattern, ...DEFAULT_PATTERN_ORDER.filter((p) => p !== knownPattern)]
    : [...DEFAULT_PATTERN_ORDER];

  // If a contact only has a single name word, patterns with last name collapse to "first";
  // deduplicate generated addresses while keeping the highest-priority pattern entry.
  const seenAddresses = new Set();
  const candidates = [];

  for (const patternKey of orderedPatterns) {
    const localPart = buildLocalPart(patternKey, first, last);
    const candidateEmail = domain ? `${localPart}@${domain}` : localPart;

    if (seenAddresses.has(candidateEmail)) continue;
    seenAddresses.add(candidateEmail);

    let confidence = "Guess";
    if (mxOk && knownPattern && patternKey === knownPattern) {
      // "Found" is only assigned when the user recorded a publicEmailSourceUrl proving where
      // this format was publicly observed (without storing the email address itself).
      confidence = publicEmailSourceUrl ? "Found" : "Likely";
    }

    candidates.push({
      patternKey,
      label: PATTERN_LABELS[patternKey],
      candidateEmail,
      confidence
    });
  }

  return {
    domain,
    knownPattern: knownPattern || null,
    publicEmailSourceUrl: publicEmailSourceUrl || null,
    candidates
  };
}

/**
 * Generates candidate email patterns and assigns Found / Likely / Guess confidence badges.
 * Never stores real email addresses and never sends any email.
 */
async function findEmailPatterns(contact) {
  const domain = String(contact.companyDomain || "").trim().toLowerCase();
  const mxStatus = await checkDomainMx(domain);
  const built = buildCandidates(contact, mxStatus.ok);

  return {
    contactId: contact.id,
    domain: built.domain,
    mxStatus,
    knownEmailPattern: built.knownPattern,
    publicEmailSourceUrl: built.publicEmailSourceUrl,
    candidates: built.candidates
  };
}

/**
 * DISABLED BY DEFAULT: Direct SMTP RCPT TO verification stub.
 *
 * Why this is intentionally disabled and NOT called anywhere:
 * 1. Blocking / IP bans: Mail providers (Google Workspace, Microsoft 365) aggressively block
 *    or rate-limit residential/cloud IPs that probe mailboxes with RCPT TO.
 * 2. Catch-all servers: Many startup domains accept RCPT TO for ANY random local-part
 *    and bounce only later, producing misleading false positives.
 * 3. Reputation risk: Repeated probing from your own server IP/domain harms deliverability
 *    for legitimate emails sent from that infrastructure.
 * 4. Ethics & assignment scope: Never probe real third-party mail servers automatically.
 */
async function verifyEmailViaSmtpDisabled(_candidateAddress) {
  throw new Error(
    "SMTP verification is disabled by design to prevent IP blocking, catch-all false positives, and reputation damage."
  );
}

module.exports = {
  DEFAULT_PATTERN_ORDER,
  buildCandidates,
  checkDomainMx,
  findEmailPatterns,
  verifyEmailViaSmtpDisabled
};
