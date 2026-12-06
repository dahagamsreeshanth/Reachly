# Email Pattern Inference Evaluation Report

Generated: 2026-12-06T16:32:22.827Z

> **Sample Size Disclaimer:** This evaluation runs on a small curated sample (`data/startups.json`, 20 contacts total). Treat any accuracy figures as directional on a small sample rather than statistically generalizable.

## Summary

- **Total contacts in dataset:** 20
- **Testable contacts (have `knownEmailPattern`):** 0
- **Predicted correctly (top-1 after hiding `knownEmailPattern`):** **0 / 0** (N/A (0 testable))

> **Why 0 testable contacts?** None of the contacts in `data/startups.json` currently have `knownEmailPattern` populated because no unverified patterns were fabricated. As you verify and add `knownEmailPattern` on contacts (especially multiple contacts sharing a domain), re-run `node scripts/evaluate.js` to measure top-1 recovery from remaining evidence.

## Mail Provider Detection Across Dataset (DNS MX + SPF)

| Provider | Count |
| --- | --- |
| `google_workspace` | 19 |
| `microsoft_365` | 0 |
| `zoho` | 0 |
| `other` | 1 |
| `none` | 0 |

| Company | Domain | Provider | MX Verified | SPF TXT Found |
| --- | --- | --- | --- | --- |
| Razorpay | `razorpay.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| Groww | `groww.in` | Google Workspace (`google_workspace`) | Yes | Yes |
| HighRadius | `highradius.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| Darwinbox | `darwinbox.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| Keka HR | `keka.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| PURE EV | `pureev.in` | Other MX (`other`) | Yes | Yes |
| Ather Energy | `atherenergy.com` | Google Workspace (`google_workspace`) | Yes | No |
| Postman | `postman.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| BrowserStack | `browserstack.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| Hasura | `hasura.io` | Google Workspace (`google_workspace`) | Yes | No |
| Sarvam AI | `sarvam.ai` | Google Workspace (`google_workspace`) | Yes | Yes |
| Delhivery | `delhivery.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| Shiprocket | `shiprocket.in` | Google Workspace (`google_workspace`) | Yes | Yes |
| Meesho | `meesho.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| Practo | `practo.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| Tata 1mg | `1mg.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| upGrad | `upgrad.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| Unacademy | `unacademy.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| Dream11 | `dream11.com` | Google Workspace (`google_workspace`) | Yes | Yes |
| Mobile Premier League | `mpl.live` | Google Workspace (`google_workspace`) | Yes | Yes |
