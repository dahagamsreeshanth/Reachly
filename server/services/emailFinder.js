const { detectProvider, PROVIDER_LABELS } = require("./discovery/providerDetect");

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
 * Checks whether a domain has valid MX records (backed by providerDetect).
 */
async function checkDomainMx(domain) {
  const info = await detectProvider(domain);

  if (!info.mxOk) {
    return {
      ok: false,
      message: "Domain does not accept email",
      records: []
    };
  }

  return {
    ok: true,
    message: "Domain accepts email (MX verified)",
    records: info.mxRecords
  };
}

/**
 * Finds whether another contact at the same domain already has a published/known pattern.
 */
function findSameDomainEvidence(contact, peerContacts) {
  const domain = String(contact.companyDomain || "").trim().toLowerCase();
  if (!domain || !Array.isArray(peerContacts)) return null;

  for (const peer of peerContacts) {
    if (!peer || peer.id === contact.id) continue;
    const peerDomain = String(peer.companyDomain || "").trim().toLowerCase();
    const peerPattern = DEFAULT_PATTERN_ORDER.includes(peer.knownEmailPattern)
      ? peer.knownEmailPattern
      : "";

    if (peerDomain === domain && peerPattern) {
      return {
        pattern: peerPattern,
        sourceUrl: String(peer.publicEmailSourceUrl || peer.sourceUrl || "").trim() || null,
        peerName: peer.name || peer.id
      };
    }
  }

  return null;
}

/**
 * Pure helper that builds ordered candidate email patterns, assigns Found / Likely / Guess
 * confidence badges, and attaches an `evidence` array explaining every score.
 */
function buildCandidates(contact, mxOk, options = {}) {
  const domain = String(contact.companyDomain || "").trim().toLowerCase();
  const { first, last } = parseNameTokens(contact.name);

  const provider = options.provider || (mxOk ? "other" : "none");
  const providerLabel = options.providerLabel || PROVIDER_LABELS[provider] || PROVIDER_LABELS.none;
  const hasSpf = Boolean(options.hasSpf);

  const knownPattern = DEFAULT_PATTERN_ORDER.includes(contact.knownEmailPattern)
    ? contact.knownEmailPattern
    : "";
  const publicEmailSourceUrl = String(contact.publicEmailSourceUrl || "").trim();
  const sameDomainEvidence = findSameDomainEvidence(contact, options.peerContacts);

  // Order priority: contact's own knownEmailPattern -> peer same-domain pattern -> default order.
  const priorityPattern = knownPattern || (sameDomainEvidence ? sameDomainEvidence.pattern : "");
  const orderedPatterns = priorityPattern
    ? [priorityPattern, ...DEFAULT_PATTERN_ORDER.filter((p) => p !== priorityPattern)]
    : [...DEFAULT_PATTERN_ORDER];

  const seenAddresses = new Set();
  const candidates = [];

  for (const patternKey of orderedPatterns) {
    const localPart = buildLocalPart(patternKey, first, last);
    const candidateEmail = domain ? `${localPart}@${domain}` : localPart;

    if (seenAddresses.has(candidateEmail)) continue;
    seenAddresses.add(candidateEmail);

    let confidence = "Guess";
    let sourceUrl = null;
    const evidence = [];

    if (!mxOk) {
      evidence.push("Domain MX check failed — all patterns downgraded to Guess");
    } else if (knownPattern && patternKey === knownPattern && publicEmailSourceUrl) {
      confidence = "Found";
      sourceUrl = publicEmailSourceUrl;
      evidence.push(`Published pattern (${patternKey}) confirmed on source page for ${contact.name}`);
      evidence.push(
        `Domain accepts email via ${providerLabel} (${hasSpf ? "MX + SPF verified" : "MX verified"})`
      );
    } else if (knownPattern && patternKey === knownPattern) {
      confidence = "Likely";
      evidence.push(`Matches recorded domain pattern (${patternKey})`);
      evidence.push(
        `Domain accepts email via ${providerLabel} (${hasSpf ? "MX + SPF verified" : "MX verified"})`
      );
    } else if (!knownPattern && sameDomainEvidence && patternKey === sameDomainEvidence.pattern) {
      confidence = "Likely";
      sourceUrl = sameDomainEvidence.sourceUrl;
      evidence.push(
        `Pattern (${patternKey}) learned from published record at the same domain (${sameDomainEvidence.peerName})`
      );
      evidence.push(
        `Domain accepts email via ${providerLabel} (${hasSpf ? "MX + SPF verified" : "MX verified"})`
      );
    } else {
      evidence.push("No published pattern evidence for this person or domain");
      evidence.push(
        `Domain accepts email via ${providerLabel} (${hasSpf ? "MX + SPF verified" : "MX verified"})`
      );
    }

    candidates.push({
      patternKey,
      label: PATTERN_LABELS[patternKey],
      candidateEmail,
      confidence,
      evidence,
      sourceUrl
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
 * Generates candidate email patterns, detects mail provider via MX + SPF,
 * and assigns Found / Likely / Guess confidence with `evidence`.
 * Never stores real email addresses and never sends any email.
 */
async function findEmailPatterns(contact, options = {}) {
  const domain = String(contact.companyDomain || "").trim().toLowerCase();
  const providerInfo = await detectProvider(domain);

  const mxStatus = providerInfo.mxOk
    ? {
        ok: true,
        message: "Domain accepts email (MX verified)",
        records: providerInfo.mxRecords
      }
    : {
        ok: false,
        message: "Domain does not accept email",
        records: []
      };

  const built = buildCandidates(contact, mxStatus.ok, {
    provider: providerInfo.provider,
    providerLabel: providerInfo.providerLabel,
    hasSpf: providerInfo.spfRecords.length > 0,
    peerContacts: options.peerContacts
  });

  return {
    contactId: contact.id,
    domain: built.domain,
    provider: providerInfo.provider,
    providerLabel: providerInfo.providerLabel,
    spfRecords: providerInfo.spfRecords,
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
