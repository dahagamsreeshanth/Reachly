# Architecture Notes & Methodology Summary

## 1. Service Overview & Design Decisions

### `server/services/cvParser.js` (CV Extraction)
- **What it does:** Extracts text from uploaded PDFs (`pdf-parse`) or raw pasted text and identifies `name`, `college`, `degree`, `gradYear`, `pastCompanies[]`, `skills[]`, `interests[]`, and `city`.
- **Why this design:** Uses a deterministic dictionary (`SKILLS_DICTIONARY`, `INTERESTS_DICTIONARY`) and conservative regex patterns rather than an LLM. This requires zero API keys, runs in milliseconds, never hallucinates skills, and makes every extracted field inspectable and editable by the user before saving.
- **File handling decision:** Uses `multer.memoryStorage()` with a 5MB cap so nothing is written to the server disk (important for stateless/ephemeral hosts like Render).

### `server/services/matcher.js` (Relevance Scoring)
- **What it does:** Pure functions (`scoreContact`, `rankContacts`) that compute a weighted overlap score between the saved `UserProfile` and each seeded `Contact`:
  - Same college: `+3`
  - Shared past company: `+3` each
  - Skill overlap: `+2` each
  - Domain/interest overlap: `+2` each
  - Same city: `+1`
- **Why this design:** Weights live in a single `MATCH_WEIGHTS` config object at the top of the file. Zero-score contacts are dropped, ties are broken alphabetically, and every point produces a human-readable reason string (`"You both studied at ..."`), which both explains the ranking in the UI and feeds the email drafter.

### `server/services/emailFinder.js` (Pattern Generation & MX Check)
- **What it does:** Generates the 5 corporate email patterns (`first@`, `first.last@`, `firstlast@`, `f.last@`, `first_last@`) for a contact's `companyDomain`, checks DNS MX records via Node's built-in `dns.promises.resolveMx`, and assigns `Found` / `Likely` / `Guess` confidence badges.
- **Why this design:**
  - Never stores real email addresses in the database or seed file.
  - Respects manually curated `knownEmailPattern` (`Likely`) and `publicEmailSourceUrl` (`Found`) metadata, and downgrades all patterns to `Guess` if MX verification fails (`"Domain does not accept email"`).
  - Keeps SMTP `RCPT TO` probing in a clearly separated, disabled-by-default function (`verifyEmailViaSmtpDisabled`) to avoid IP blacklisting, catch-all false positives, and reputation harm.

### `server/services/emailDrafter.js` (Fact-Grounded Drafting)
- **What it does:** Builds a short (<120 words) cold email from a template using only facts shared in `matcher.js` reasons, plus optional local Ollama polishing when `USE_LLM=true`.
- **Why this design:**
  - Template-first guarantees zero fabricated credentials or claims.
  - Optional Ollama integration uses Node's built-in `fetch` with a 10s timeout and a word-count guardrail; if Ollama is offline or `USE_LLM=false` (default), it falls back cleanly to the deterministic template.

### `server/services/mailer.js` (Safe Test Delivery)
- **What it does:** Sends emails via `nodemailer` using SMTP credentials from `.env`.
- **Why this design:** Enforces the safety invariant at the function signature level — `sendTestEmail({ subject, body })` does not even accept a `to` address and always sends exclusively to `process.env.TEST_RECIPIENT`.

### Data Model Decisions
- **`Contact.id` string slug:** Using a human-readable unique `id` (e.g., `placeholder-founder-1`) alongside MongoDB `_id` keeps URLs (`/contacts/placeholder-founder-1`) readable and lets `npm run seed` replace `Startups` and `Contacts` cleanly whenever `data/startups.json` is edited, while preserving `UserProfile` and `Outreach`.

---

## 2. What Was Intentionally Cut (and Why)

1. **Multi-user Authentication & Accounts:** Cut to keep the walkthrough focused on the core outreach pipeline (parse → match → verify domain → draft → test-send → track). Adding JWT/session auth later only requires scoping `UserProfile` and `Outreach` by `userId`.
2. **Automated Web Scraping / LinkedIn Fetching:** Excluded for legal, ethical, and reliability reasons. Replacing scraping with a hand-curated `data/startups.json` guarantees data provenance and zero brittle selectors.
3. **Paid Enrichment / Verification / LLM APIs:** Excluded so anyone can clone, seed, and run the entire stack for `$0` using open-source tools and free tiers.
4. **Live SMTP Mailbox Probing (`RCPT TO`):** Kept disabled in code due to catch-all domains, IP blocks, and sender reputation risk.
5. **Real Recipient Sending & Automated Follow-up Sequences:** Intentionally blocked server-side (`TEST_RECIPIENT` only) to prevent accidental spam during development and testing.
