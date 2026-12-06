const dns = require("dns").promises;

const PROVIDER_LABELS = {
  google_workspace: "Google Workspace",
  microsoft_365: "Microsoft 365",
  zoho: "Zoho Mail",
  other: "Other MX",
  none: "None"
};

/**
 * Runs a DNS promise with a short timeout so slow/unresponsive domains never hang requests.
 */
function withTimeout(promise, ms = 4000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("DNS lookup timed out")), ms))
  ]);
}

/**
 * Classifies an email hosting provider from MX hosts and SPF TXT records.
 */
function classifyProvider(mxRecords, spfRecords) {
  const mxHosts = mxRecords.map((r) => r.exchange.toLowerCase()).join(" ");
  const spfText = spfRecords.join(" ").toLowerCase();

  if (
    /google\.com|googlemail\.com|aspmx\.l\.google\.com|smtp\.google\.com/.test(mxHosts) ||
    /_spf\.google\.com/.test(spfText)
  ) {
    return "google_workspace";
  }

  if (
    /protection\.outlook\.com|outlook\.com|office365/.test(mxHosts) ||
    /spf\.protection\.outlook\.com/.test(spfText)
  ) {
    return "microsoft_365";
  }

  if (/zoho\.com|zoho\.in|zohomail\.com/.test(mxHosts) || /zoho\.(com|in)/.test(spfText)) {
    return "zoho";
  }

  if (mxRecords.length > 0) {
    return "other";
  }

  return "none";
}

/**
 * Inspects DNS MX and SPF (TXT) records for a domain using Node's built-in dns module.
 * Never connects to any SMTP server and never stores email addresses.
 */
async function detectProvider(domain) {
  const cleanDomain = String(domain || "").trim().toLowerCase();
  if (!cleanDomain || !cleanDomain.includes(".")) {
    return {
      domain: cleanDomain,
      provider: "none",
      providerLabel: PROVIDER_LABELS.none,
      mxOk: false,
      mxRecords: [],
      spfRecords: []
    };
  }

  const [mxResult, txtResult] = await Promise.allSettled([
    withTimeout(dns.resolveMx(cleanDomain), 4000),
    withTimeout(dns.resolveTxt(cleanDomain), 4000)
  ]);

  const rawMx = mxResult.status === "fulfilled" && Array.isArray(mxResult.value) ? mxResult.value : [];
  // Filter RFC 7505 null-MX ("." or empty) which indicates a domain explicitly rejects email.
  const mxRecords = rawMx
    .filter((rec) => rec && rec.exchange && rec.exchange !== ".")
    .sort((a, b) => a.priority - b.priority)
    .map((r) => ({ exchange: r.exchange, priority: r.priority }));

  const rawTxt = txtResult.status === "fulfilled" && Array.isArray(txtResult.value) ? txtResult.value : [];
  const spfRecords = rawTxt
    .map((chunks) => (Array.isArray(chunks) ? chunks.join("") : String(chunks || "")))
    .filter((txt) => txt.toLowerCase().includes("v=spf1"));

  const mxOk = mxRecords.length > 0;
  const provider = mxOk ? classifyProvider(mxRecords, spfRecords) : "none";

  return {
    domain: cleanDomain,
    provider,
    providerLabel: PROVIDER_LABELS[provider] || PROVIDER_LABELS.none,
    mxOk,
    mxRecords,
    spfRecords
  };
}

module.exports = {
  PROVIDER_LABELS,
  classifyProvider,
  detectProvider
};
