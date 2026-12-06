const fs = require("fs");
const path = require("path");
const { findEmailPatterns } = require("../server/services/emailFinder");
const { detectProvider } = require("../server/services/discovery/providerDetect");

async function runEvaluation() {
  const seedPath = path.resolve(__dirname, "../data/startups.json");
  const reportPath = path.resolve(__dirname, "../docs/evaluation-report.md");

  const data = JSON.parse(fs.readFileSync(seedPath, "utf-8"));
  const contacts = Array.isArray(data.contacts) ? data.contacts : [];

  // 1. Inspect DNS MX + SPF providers across all contacts in data/startups.json
  const providerCounts = {
    google_workspace: 0,
    microsoft_365: 0,
    zoho: 0,
    other: 0,
    none: 0
  };
  const providerRows = [];

  for (const contact of contacts) {
    const info = await detectProvider(contact.companyDomain);
    providerCounts[info.provider] = (providerCounts[info.provider] || 0) + 1;
    providerRows.push({
      id: contact.id,
      company: contact.company,
      domain: contact.companyDomain,
      provider: info.provider,
      providerLabel: info.providerLabel,
      mxOk: info.mxOk,
      hasSpf: info.spfRecords.length > 0
    });
  }

  // 2. Evaluate leave-one-out pattern prediction on contacts with knownEmailPattern
  const testableContacts = contacts.filter(
    (c) => typeof c.knownEmailPattern === "string" && c.knownEmailPattern.trim() !== ""
  );

  const evalResults = [];
  let correctCount = 0;

  for (const contact of testableContacts) {
    const expectedPattern = contact.knownEmailPattern.trim();

    // Hide the contact's own knownEmailPattern and publicEmailSourceUrl
    const maskedContact = {
      ...contact,
      knownEmailPattern: "",
      publicEmailSourceUrl: ""
    };
    const peerContacts = contacts.filter((other) => other.id !== contact.id);

    const finderResult = await findEmailPatterns(maskedContact, { peerContacts });
    const topCandidate = finderResult.candidates[0] || null;
    const predictedPattern = topCandidate ? topCandidate.patternKey : "";
    const isCorrect = predictedPattern === expectedPattern;
    if (isCorrect) correctCount += 1;

    evalResults.push({
      id: contact.id,
      name: contact.name,
      company: contact.company,
      domain: contact.companyDomain,
      expectedPattern,
      predictedPattern,
      confidence: topCandidate ? topCandidate.confidence : "Guess",
      provider: finderResult.provider,
      correct: isCorrect
    });
  }

  const totalContacts = contacts.length;
  const testableCount = testableContacts.length;
  const accuracyPct =
    testableCount > 0 ? `${Math.round((correctCount / testableCount) * 100)}%` : "N/A (0 testable)";

  console.log("=== Email Pattern Inference Evaluation ===");
  console.log(`Total contacts in dataset: ${totalContacts}`);
  console.log(`Testable contacts (with knownEmailPattern): ${testableCount}`);
  console.log(`Predicted correctly (top-1): ${correctCount} / ${testableCount} (${accuracyPct})`);
  console.log("Note: This sample is small and intended for local evaluation only.");
  console.log("\nProvider breakdown across dataset:");
  for (const [prov, count] of Object.entries(providerCounts)) {
    console.log(`  ${prov}: ${count}`);
  }

  const lines = [
    "# Email Pattern Inference Evaluation Report",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    `> **Sample Size Disclaimer:** This evaluation runs on a small curated sample (\`data/startups.json\`, ${totalContacts} contacts total). Treat any accuracy figures as directional on a small sample rather than statistically generalizable.`,
    "",
    "## Summary",
    "",
    `- **Total contacts in dataset:** ${totalContacts}`,
    `- **Testable contacts (have \`knownEmailPattern\`):** ${testableCount}`,
    `- **Predicted correctly (top-1 after hiding \`knownEmailPattern\`):** **${correctCount} / ${testableCount}** (${accuracyPct})`,
    ""
  ];

  if (testableCount === 0) {
    lines.push(
      "> **Why 0 testable contacts?** None of the contacts in `data/startups.json` currently have `knownEmailPattern` populated because no unverified patterns were fabricated. As you verify and add `knownEmailPattern` on contacts (especially multiple contacts sharing a domain), re-run `node scripts/evaluate.js` to measure top-1 recovery from remaining evidence.",
      ""
    );
  } else {
    lines.push(
      "## Per-Contact Evaluation Results",
      "",
      "| Contact | Company | Expected | Top-1 Predicted | Confidence | Provider | Correct? |",
      "| --- | --- | --- | --- | --- | --- | --- |"
    );
    for (const r of evalResults) {
      lines.push(
        `| ${r.name} | ${r.company} | \`${r.expectedPattern}\` | \`${r.predictedPattern}\` | ${r.confidence} | \`${r.provider}\` | ${r.correct ? "Yes" : "No"} |`
      );
    }
    lines.push("");
  }

  lines.push(
    "## Mail Provider Detection Across Dataset (DNS MX + SPF)",
    "",
    "| Provider | Count |",
    "| --- | --- |",
    `| \`google_workspace\` | ${providerCounts.google_workspace} |`,
    `| \`microsoft_365\` | ${providerCounts.microsoft_365} |`,
    `| \`zoho\` | ${providerCounts.zoho} |`,
    `| \`other\` | ${providerCounts.other} |`,
    `| \`none\` | ${providerCounts.none} |`,
    "",
    "| Company | Domain | Provider | MX Verified | SPF TXT Found |",
    "| --- | --- | --- | --- | --- |"
  );

  for (const row of providerRows) {
    lines.push(
      `| ${row.company} | \`${row.domain}\` | ${row.providerLabel} (\`${row.provider}\`) | ${row.mxOk ? "Yes" : "No"} | ${row.hasSpf ? "Yes" : "No"} |`
    );
  }
  lines.push("");

  fs.writeFileSync(reportPath, lines.join("\n"), "utf-8");
  console.log(`\nWrote evaluation report to ${reportPath}`);
}

runEvaluation().catch((err) => {
  console.error("Evaluation failed:", err);
  process.exit(1);
});
