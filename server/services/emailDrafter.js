const env = require("../utils/env");

/**
 * Formats a match reason from matcher.js into a natural sentence clause
 * without adding any facts outside the matched overlap.
 */
function formatSharedConnectionLine(reasons, contact) {
  if (!Array.isArray(reasons) || reasons.length === 0) {
    return `I've been following ${contact.company || "your team"}'s work and would value learning from your experience building it.`;
  }

  // Pick the strongest (first) match reason so the email stays focused and under 120 words.
  const topReason = reasons[0];

  if (topReason.startsWith("You both studied at ")) {
    const college = topReason.replace("You both studied at ", "");
    return `I noticed we both studied at ${college}, and I've been following what you're building at ${contact.company}.`;
  }

  if (topReason.startsWith("You both worked at ")) {
    const company = topReason.replace("You both worked at ", "");
    return `I noticed we both spent time at ${company}, and I've been following what you're building at ${contact.company}.`;
  }

  if (topReason.startsWith("Shared skill: ")) {
    const skill = topReason.replace("Shared skill: ", "");
    return `I noticed we both work with ${skill}, and I've been following what you're building at ${contact.company}.`;
  }

  if (topReason.startsWith("Shared domain/interest: ")) {
    const domain = topReason.replace("Shared domain/interest: ", "");
    return `I share a strong interest in ${domain} and have been following your work at ${contact.company}.`;
  }

  if (topReason.startsWith("You are both based in ")) {
    const city = topReason.replace("You are both based in ", "");
    return `I'm also based in ${city} and have been following what you're building at ${contact.company}.`;
  }

  return `${topReason}, and I've been following what you're building at ${contact.company}.`;
}

/**
 * Builds a concise (<120 words) template-based cold email using ONLY facts
 * verified in the shared match reasons and contact/profile records.
 */
function buildTemplateDraft(userProfile, contact, reasons) {
  const contactFirstName = (contact.name || "there").trim().split(/\s+/)[0];
  const senderName = (userProfile && userProfile.name ? userProfile.name : "An aspiring builder").trim();

  const sharedLine = formatSharedConnectionLine(reasons, contact);

  const subject =
    reasons && reasons.length > 0
      ? `Quick hello — ${contact.company}`
      : `Quick question about ${contact.company}`;

  const body = [
    `Hi ${contactFirstName},`,
    "",
    sharedLine,
    "",
    `I'm exploring full-stack engineering opportunities and would really appreciate a quick 15-minute chat to hear your perspective on building at ${contact.company}.`,
    "",
    "No worries at all if your week is packed.",
    "",
    "Best,",
    senderName
  ].join("\n");

  return { subject, body };
}

/**
 * Optionally polishes the template body using a local Ollama instance.
 * Only runs when USE_LLM=true. Falls back to the template draft on any error.
 */
async function tryPolishWithOllama(templateDraft) {
  if (!env.useLlm) {
    return { ...templateDraft, polishedWithLlm: false };
  }

  const prompt = [
    "Rewrite the following cold email so it reads naturally while staying under 110 words.",
    "STRICT RULE: Do NOT add any new facts, names, colleges, companies, metrics, or claims that are not already in the original email.",
    "Return ONLY the revised email body text (no subject line, no commentary).",
    "",
    "Original email:",
    templateDraft.body
  ].join("\n");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(`${env.ollamaUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: env.ollamaModel,
        prompt,
        stream: false
      })
    });

    if (!response.ok) {
      return { ...templateDraft, polishedWithLlm: false };
    }

    const data = await response.json();
    const polishedBody = typeof data.response === "string" ? data.response.trim() : "";

    // Guardrail: reject empty or overly long outputs and fall back to the deterministic template.
    const wordCount = polishedBody ? polishedBody.split(/\s+/).length : 0;
    if (!polishedBody || wordCount > 140) {
      return { ...templateDraft, polishedWithLlm: false };
    }

    return {
      subject: templateDraft.subject,
      body: polishedBody,
      polishedWithLlm: true
    };
  } catch (_err) {
    // Graceful fallback whenever Ollama is offline or unreachable.
    return { ...templateDraft, polishedWithLlm: false };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Generates an editable short cold email draft for a contact.
 */
async function generateEmailDraft(userProfile, contact, reasons) {
  const template = buildTemplateDraft(userProfile, contact, reasons);
  return tryPolishWithOllama(template);
}

module.exports = {
  buildTemplateDraft,
  generateEmailDraft
};
