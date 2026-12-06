# Email Finding & Verification Methodology Notes

> Reference notes for manually researching founder contact patterns using only public, ethical sources — without scraping or storing unverified personal emails in seed data.

## 1. Public Sources to Use (Manual Research)

When replacing placeholder records in `data/startups.json` with real public facts, use only openly published sources:

1. **Company Website**
   - `/about`, `/team`, `/contact`, `/press`, or `/careers` pages often list a generic format (e.g., `careers@company.in`) or a founder's public contact format.
   - Footer legal/privacy/security pages (`security@`, `hello@`) confirm the active mail domain.
2. **Press Releases & News Coverage**
   - Official press kits, startup launch announcements, or media contact sections frequently publish a spokesperson's email pattern.
3. **GitHub Profiles & Public Commits**
   - Founders with public open-source repositories sometimes display a public work email on their GitHub profile or in public commit metadata.
4. **Conference Speaker Pages & Podcasts**
   - Startup events, developer conference speaker bios, and hackathon mentor pages often list a public contact or company format.

If you observe a company's public format (for example `first.last`), record `"knownEmailPattern": "first.last"` in `data/startups.json`. If you saw the address published on a public page, record that page's URL in `"publicEmailSourceUrl"` — **never store the actual email address in the seed file**.

---

## 2. Verification Steps

1. **Pattern Generation (`services/emailFinder.js`)**
   - Generate the 5 common corporate patterns for `(first, last, companyDomain)`:
     - `first@domain`
     - `first.last@domain`
     - `firstlast@domain`
     - `f.last@domain`
     - `first_last@domain`
2. **DNS MX Record Check (Free, Built-in `dns.resolveMx`)**
   - Query DNS MX records for `companyDomain`.
   - Reject missing domains, DNS failures, and RFC 7505 null-MX (`"."`) records (`"Domain does not accept email"`).
   - If MX fails, downgrade all candidate patterns to `"Guess"`.
3. **Confidence Assignment**
   - **Found**: `MX` passes AND `knownEmailPattern` is set AND `publicEmailSourceUrl` is provided.
   - **Likely**: `MX` passes AND `knownEmailPattern` is set (no `publicEmailSourceUrl`).
   - **Guess**: All other patterns, or all patterns when `MX` fails.
4. **Why Direct SMTP Verification (`RCPT TO`) Is Disabled**
   - Live SMTP probing is kept in `verifyEmailViaSmtpDisabled()` and never called because:
     - Major mail hosts (Google Workspace, Microsoft 365) rate-limit or block probing IPs.
     - Catch-all domains accept any local-part during `RCPT TO`, creating false positives.
     - Unsolicited probing damages sender IP/domain reputation.

---

## 3. Cost-per-1,000-Founders Formula (Variables to Fill In)

Leave pricing variables blank until you substitute quotes from whichever data/verification vendors you evaluate in your methodology write-up:

$$\text{Cost per 1,000 founders} = N \times (C_{\text{source}} + C_{\text{enrich}} + C_{\text{verify}}) + C_{\text{infra}}$$

Where:
- $N = 1000$ founders
- $C_{\text{source}}$ = cost per founder to collect company/founder records (e.g., `\$0` if manually curated from public sources)
- $C_{\text{enrich}}$ = cost per founder for domain/pattern lookup (e.g., `\$0` using manual public research + pattern rules, or vendor per-lookup price `P_enrich`)
- $C_{\text{verify}}$ = cost per email check if using a third-party verification API (e.g., `\$0` using free Node `dns.resolveMx`, or vendor per-check price `P_verify`)
- $C_{\text{infra}}$ = fixed monthly hosting/database cost amortized per batch of 1,000 founders (e.g., `\$0` on Vercel Hobby + Render Free + MongoDB Atlas M0 free tier)

**Example calculation template:**
- Self-hosted / free-tier stack: $1000 \times (\$0 + \$0 + \$0) + \$0 = \$0$ (manual curation time only).
- Paid API comparison: substitute your chosen vendor's quoted `P_enrich` and `P_verify` per-credit rates into the formula above.
