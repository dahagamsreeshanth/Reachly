/**
 * Converts either a comma-separated string or an array of values into
 * a clean, deduplicated array of non-empty trimmed strings.
 */
function normalizeStringArray(input) {
  const rawItems = Array.isArray(input)
    ? input
    : typeof input === "string"
      ? input.split(",")
      : [];

  const seen = new Set();
  const result = [];

  for (const item of rawItems) {
    const trimmed = String(item || "").trim();
    if (!trimmed) continue;

    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }

  return result;
}

/**
 * Safely trims a string field, returning "" for null/undefined.
 */
function cleanString(value) {
  return typeof value === "string" ? value.trim() : "";
}

module.exports = {
  normalizeStringArray,
  cleanString
};
