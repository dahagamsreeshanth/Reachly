/**
 * Scoring weights for matching a user profile against startup founders/contacts.
 * Kept in one config object at the top so ranking behavior is transparent and easy to tune.
 */
const MATCH_WEIGHTS = {
  sameCollege: 3,
  sharedPastCompany: 3, // per shared company
  skillOverlap: 2, // per shared skill
  domainOverlap: 2, // per shared domain/interest
  sameCity: 1
};

/**
 * Normalizes a string for case-insensitive comparison.
 */
function normalizeText(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/**
 * Finds items present in both arrays (case-insensitive), preserving the contact's casing
 * for readable output. Deduplicates matches so repeated tags are never double-counted.
 */
function findListOverlap(userList, contactList) {
  const userSet = new Set(
    (Array.isArray(userList) ? userList : []).map(normalizeText).filter(Boolean)
  );
  if (userSet.size === 0) return [];

  const seen = new Set();
  const overlaps = [];

  for (const rawItem of Array.isArray(contactList) ? contactList : []) {
    const clean = typeof rawItem === "string" ? rawItem.trim() : "";
    const normalized = clean.toLowerCase();
    if (!normalized || seen.has(normalized)) continue;

    if (userSet.has(normalized)) {
      seen.add(normalized);
      overlaps.push(clean);
    }
  }

  return overlaps;
}

/**
 * Computes a deterministic relevance score and human-readable reasons for one contact.
 * Pure function: does not touch the database or mutate inputs.
 */
function scoreContact(profile, contact) {
  if (!profile || !contact) {
    return { score: 0, reasons: [] };
  }

  let score = 0;
  const reasons = [];

  // 1. Same college (+3)
  const userCollege = normalizeText(profile.college);
  const contactCollege = normalizeText(contact.college);
  if (userCollege && contactCollege && userCollege === contactCollege) {
    score += MATCH_WEIGHTS.sameCollege;
    reasons.push(`You both studied at ${contact.college.trim()}`);
  }

  // 2. Shared past companies (+3 each)
  const sharedCompanies = findListOverlap(profile.pastCompanies, contact.pastCompanies);
  for (const company of sharedCompanies) {
    score += MATCH_WEIGHTS.sharedPastCompany;
    reasons.push(`You both worked at ${company}`);
  }

  // 3. Skill overlap (+2 each)
  const sharedSkills = findListOverlap(profile.skills, contact.skills);
  for (const skill of sharedSkills) {
    score += MATCH_WEIGHTS.skillOverlap;
    reasons.push(`Shared skill: ${skill}`);
  }

  // 4. Domain / interest overlap (+2 each)
  const sharedDomains = findListOverlap(profile.interests, contact.domains);
  for (const domain of sharedDomains) {
    score += MATCH_WEIGHTS.domainOverlap;
    reasons.push(`Shared domain/interest: ${domain}`);
  }

  // 5. Same city (+1)
  const userCity = normalizeText(profile.city);
  const contactCity = normalizeText(contact.city);
  if (userCity && contactCity && userCity === contactCity) {
    score += MATCH_WEIGHTS.sameCity;
    reasons.push(`You are both based in ${contact.city.trim()}`);
  }

  return { score, reasons };
}

/**
 * Ranks all contacts for the saved profile, drops zero-score contacts,
 * and sorts descending by score (with alphabetical name tie-breaker).
 */
function rankContacts(profile, contacts) {
  if (!profile || !Array.isArray(contacts)) return [];

  return contacts
    .map((contact) => {
      const { score, reasons } = scoreContact(profile, contact);
      return {
        contact,
        score,
        reasons
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (a.contact.name || "").localeCompare(b.contact.name || "");
    });
}

module.exports = {
  MATCH_WEIGHTS,
  scoreContact,
  rankContacts
};
