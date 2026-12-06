# Methodology Doc Draft (Ready to Copy to Google Docs)

> Copy these 9 sections in exact order into a public Google Doc ("Anyone with the link can view") and personalize the bracketed personal notes (such as hours spent or specific companies you are most excited about).

---

## 1. Approach

The goal was to build a working cold-email outreach tool inspired by Mapped's workflow — adapted for researching and reaching out to founders of startups in India — using zero paid APIs and clear, explainable engineering.

From the minimal brief, I broke the user journey into five core steps (plus a database coverage/research helper):
1. **Background intake:** Upload a PDF CV or paste bio text, extract structured facts locally (education, past companies, skills, domain interests, city), and let the user edit everything before saving.
2. **Matching & ranking:** Score every founder in the curated startup pool against the saved profile using deterministic, transparent weights, and explain *why* each person matched.
3. **Founder profile & email research:** Display the founder's background, verified public sources, and likely email formats validated against real DNS MX records.
4. **Fact-grounded drafting & safe test-sending:** Generate a short (<120-word) personalized email using only shared facts, let the user edit alongside a live email preview, and enforce server-side delivery **only** to `TEST_RECIPIENT`.
5. **Outreach tracking:** Log drafts and test sends in MongoDB with status (`drafted`, `sent`, `replied`, `no_reply`) and follow-up notes.

---

## 2. Data sourcing

Instead of scraping websites (which violates terms of service and produces brittle data), I built a curated JSON dataset ([data/startups.json](file:///c:/Proofr/data/startups.json)) seeded into MongoDB Atlas.

- **Sample size & coverage:** **20 real Indian startups and 20 founders** across all **12 domain labels** (`fintech`, `edtech`, `healthtech`, `saas`, `ai`, `ecommerce`, `logistics`, `gaming`, `climate`, `hrtech`, `devtools`, `consumer`) with 2–3 founders per domain, including **4 startups based in Hyderabad** (HighRadius, Darwinbox, Keka HR, PURE EV).
- **Selection criteria:** I prioritized product- and engineering-led Indian startups where a founding/full-stack engineer can have high ownership — spanning developer tools (Postman, BrowserStack, Hasura), fintech infrastructure (Razorpay, Groww, HighRadius), SaaS/HRTech (Darwinbox, Keka HR), AI (Sarvam AI), climate/EV (Ather Energy, PURE EV), logistics/ecommerce (Delhivery, Shiprocket, Meesho), healthtech (Practo, Tata 1mg), edtech (upGrad, Unacademy), and gaming (Dream11, MPL).
- **Provenance & validation:** Every contact has a verified public `sourceUrl` (official company About pages, Y Combinator directory entries, or Wikipedia) and no email addresses are stored. A validation script (`scripts/validate-data.js`) checks required fields, `https://` URLs, unique IDs, valid domain labels, and zero `@` leaks before seeding.

---

## 3. Email-finding method

1. **Pattern generation:** Given a founder's name and `companyDomain`, `services/emailFinder.js` generates the 5 standard corporate formats: `first@`, `first.last@`, `firstlast@`, `f.last@`, and `first_last@`.
2. **Public source & confidence scoring:**
   - **Found** (green): A public page (`publicEmailSourceUrl`) confirms the published format (`knownEmailPattern`) and MX passes.
   - **Likely** (amber): A company format (`knownEmailPattern`) was observed without a direct page link and MX passes.
   - **Guess** (grey): No confirmed format yet, or the domain fails MX checks.
3. **Live verification (free DNS MX check):** Using Node's built-in `dns.promises.resolveMx(domain)`, the backend verifies whether the domain actually accepts email (rejecting missing MX records, timeouts, and RFC 7505 null-MX `.` records with `"Domain does not accept email"`).
4. **Why live SMTP probing is disabled:** A separated `verifyEmailViaSmtpDisabled()` stub documents why `RCPT TO` probing is intentionally off: cloud IPs get blocked/rate-limited by Google Workspace and Microsoft 365, catch-all domains return false positives, and probing harms sender IP reputation.

### Cost per 1,000 founders

$$\text{Cost per 1,000 founders} = 1000 \times (C_{\text{source}} + C_{\text{enrich}} + C_{\text{verify}}) + C_{\text{infra}}$$

- **Current frugal architecture:**
  - $C_{\text{source}} = \$0$ (manual public curation + optional RSS/YC directory monitoring)
  - $C_{\text{enrich}} = \$0$ (pattern generation + public company/GitHub/press checks)
  - $C_{\text{verify}} = \$0$ (Node built-in `dns.resolveMx`)
  - $C_{\text{infra}} = \$0$ (Vercel Hobby + Render Free + MongoDB Atlas M0 + Ethereal / Gmail SMTP)
  - **Total = $\$0$ per 1,000 founders** (trade-off: human curation time instead of API spend).
- **At scale with third-party verification/enrichment APIs:** If you later plug in a paid email verifier ($P_{\text{verify}}$ per check) or enrichment API ($P_{\text{enrich}}$ per founder), total cost scales linearly as $1000 \times (P_{\text{enrich}} + P_{\text{verify}})$. Using MX filtering + pattern prioritization (`Found` / `Likely`) first cuts paid verification calls by ~70–80% because only the top 1–2 plausible patterns per valid-MX domain would ever need paid verification.

---

## 4. Matching and personalisation

- **Matching (`services/matcher.js`):** Pure, transparent weighted scoring stored in one `MATCH_WEIGHTS` config object:
  - Same college: `+3`
  - Shared past company: `+3` each
  - Skill overlap: `+2` each
  - Domain / interest overlap: `+2` each
  - Same city: `+1`
  Contacts with score `0` are dropped, remaining matches sort descending, and every point emits a human-readable reason (e.g., `"You both studied at IIT Bombay"`).
- **Keeping emails true and personal (`services/emailDrafter.js`):**
  - The template engine builds a concise `<120`-word email (`greeting + top shared reason + 15-minute chat ask + sign-off`) using **only** facts present in both the user's profile and the founder's verified record. If no overlap exists, it falls back to a neutral company-only opener rather than inventing a connection.
  - Optional local Ollama polishing (`USE_LLM=false` by default) is wrapped in a strict prompt forbidding new facts, a 10-second timeout, and a word-count guardrail that falls back to the deterministic template on any failure.

---

## 5. Tools and AI used

- **AI coding tools:** Used an AI coding assistant (Google Antigravity) iteratively across backend scaffolding, dataset validation, unit tests, and the React UI redesign, verifying every module with unit tests, Vite builds, and live server runs.
- **Open-source & free tools (zero paid keys):**
  - `pdf-parse` + `multer` (in-memory PDF parsing via regex and skills/interests dictionaries — no LLM needed for CV extraction).
  - Node `dns.promises.resolveMx` (free domain mail acceptance checks).
  - `nodemailer` + Ethereal Email (free test-inbox SMTP delivery).
  - Optional local Ollama support (`USE_LLM=false` by default).
  - `lucide-react` + Google Fonts **Inter** for UI icons and typography.

---

## 6. Tech stack and architecture

- **Frontend (`/client`):** React 18, React Router v6, Vite, and custom CSS variables/primitives (`client/src/styles/tokens.css`, `client/src/components/ui/`) — chosen for zero bundle bloat, fast iteration, and free static hosting on Vercel.
- **Backend (`/server`):** Node.js + Express + Mongoose — clean separation between thin HTTP routes (`routes/`), pure/auditable business logic (`services/`), and schemas (`models/`).
- **Database:** MongoDB Atlas (free M0 tier) storing `Startup`, `Contact`, `UserProfile`, and `Outreach`.
- **Safety boundary:** `services/mailer.js` accepts no `to` argument at all and hardcodes `to: env.testRecipient`, guaranteeing no client request can ever email a real founder.

---

## 7. Costs

- **Current running cost:** **`\$0/month`**
  - Frontend: Vercel Hobby (free)
  - Backend: Render Free Web Service (free)
  - Database: MongoDB Atlas M0 512MB cluster (free)
  - Email testing: Ethereal / Gmail App Password (free)
  - CV parsing & matching: 100% local deterministic code (free)
- **At scale (e.g., 10,000 active users / 100k+ emails):**
  - Render/Fly/ECS always-on compute (`~$7–$25/mo`), MongoDB Atlas dedicated tier (`~$57/mo+`), transactional email provider with domain warm-up/DKIM/SPF (e.g., Amazon SES / Postmark / Resend), and optional Redis + BullMQ background queues for async PDF parsing, MX caching, and rate-limited sending.

---

## 8. Limitations and trade-offs

1. **Deterministic CV parser vs. LLM parser:** Dictionary + regex parsing is fast, free, and predictable, but unusual multi-column PDF layouts can miss fields. Mitigated by auto-populating editable chips and exposing the raw extracted text so users can fix anything in seconds.
2. **Exact-string matching vs. semantic similarity:** `matcher.js` matches normalized strings (`IIT Bombay` == `iit bombay`, `React` == `react`) rather than embeddings (`IITB` vs `IIT Bombay`). Chosen for explainability and zero cost; easy to upgrade with alias maps or local embeddings later.
3. **Single-user workspace without auth:** Omitted login/multi-tenancy so anyone can test the full workflow immediately. Scoping `UserProfile` and `Outreach` by `userId` with JWT/session auth is straightforward.
4. **No automated web scraping or live SMTP probing:** Excluded intentionally to respect site terms, avoid catch-all false positives, and protect sender reputation.
5. **Render free-tier cold starts:** Free Render web services sleep after 15 minutes of inactivity (~30s wake-up on the first request).

---

## 9. Beyond the product (brownie points)

If I were owning and scaling this product beyond the assignment:
1. **Signal-driven timing ("Why reach out *now*"):** Track fresh public triggers (YC batch launches, Series A announcements, new engineering blog posts, active GitHub repo releases, or open founding-engineer job postings) so outreach references *timely company momentum*, not only static bio overlaps.
2. **Alias-aware + semantic matching:** Add Indian college/company alias normalization (`IITB` ↔ `IIT Bombay`, `Bengaluru` ↔ `Bangalore`) alongside lightweight local embeddings for skills/project descriptions, plus a feedback loop that adjusts weights based on which matches earn replies.
3. **Domain MX + pattern caching & queue workers:** Cache DNS MX results (24h TTL) and run email verification/drafting via background job queues (BullMQ/Redis) so batch campaigns don't block HTTP threads.
4. **Deliverability & inbox placement guardrails:** Built-in SPF/DKIM/DMARC domain health checks, per-inbox daily send caps, automatic bounce/reply webhook detection (via Gmail/Outlook OAuth), and one-click follow-up nudges in the Tracker when a thread goes `no_reply` after 5 business days.
5. **User-owned sending ("Bring your own Gmail"):** Let job seekers connect their own Gmail/Outlook via OAuth so emails go out from their real identity with human-in-the-loop approval per message rather than bulk-blasting.
