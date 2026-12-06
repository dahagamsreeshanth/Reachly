# Reachly — Cold-Email Outreach Tool for Indian Startups

**Reachly** is a full-stack cold-email outreach tool inspired by **Mapped**, built for discovering and reaching out to founders at Indian startups using a curated public dataset.

### Core Workflow
1. **Profile (`/`)** — Upload a PDF CV or paste bio text; Reachly extracts your college, degree, past companies, skills, city, and domain interests locally (no LLM) as editable chips.
2. **Matches (`/matches`)** — Ranks founders by weighted overlap (`+3` same college, `+3` shared company, `+2` skill, `+2` domain, `+1` city), shows why each match is relevant, and supports filtering by domain/city.
3. **Contact Profile (`/contacts/:id`)** — Displays the founder's background, verified source links, live DNS MX + SPF mail provider detection, candidate email patterns (`Found` / `Likely` / `Guess`), and a **"Why?"** evidence breakdown per pattern.
4. **Email Review (`/review`)** — Generates a short (`<120`-word) cold email using *only* shared facts alongside a live email preview, and test-sends exclusively to your `TEST_RECIPIENT` inbox.
5. **Outreach Tracker (`/tracker`)** — Tracks `Drafted`, `Sent (test)`, `Replied`, and `No reply` statuses with follow-up notes.
6. **Add Company (`/add-company`)** — Checks existing domain records, generates pattern previews & JSON seed snippets without scraping, and shows live database coverage across domains and Hyderabad.

---

## Safety & Zero-Cost Guarantees
- **Zero paid APIs or API keys required:** Built entirely with open-source packages and free hosting tiers.
- **Test-inbox only:** `POST /api/email/send-test` ignores any recipient sent by the client and **always** sends exclusively to `TEST_RECIPIENT` configured in `.env`.
- **No scraping or SMTP probing:** Startup data comes from [data/startups.json](data/startups.json); email verification uses Node's `dns` MX + SPF TXT lookups only (`verifyEmailViaSmtpDisabled()` stays disabled).
- **LLM off by default:** CV parsing uses `pdf-parse`, dictionaries, and regex; email drafting uses fact-grounded templates (`USE_LLM=false` by default, with optional local Ollama support).
- **No secrets in git:** `.env` is ignored by [.gitignore](.gitignore); only [.env.example](.env.example) is committed.

---

## Quick Start (Local Setup in 5 Minutes)

### Prerequisites
- **Node.js 18+** (tested with Node's built-in `fetch` and `node --test`)
- **MongoDB** — either a free **MongoDB Atlas M0** cluster or local MongoDB Community (`mongodb://127.0.0.1:27017/reachly`)
- *(Optional, for testing emails)* A free disposable SMTP inbox from **[ethereal.email/create](https://ethereal.email/create)** (or a Gmail App Password)

### Step 1: Clone & install dependencies
```bash
git clone https://github.com/dahagamsreeshanth/Reachly.git
cd Reachly

# Install backend and frontend packages
cd server && npm install
cd ../client && npm install
cd ..
```

### Step 2: Configure `.env`
Copy `.env.example` to `.env` in the project root:

- **Mac / Linux:**
  ```bash
  cp .env.example .env
  ```
- **Windows PowerShell:**
  ```powershell
  Copy-Item .env.example .env
  ```

Open `.env` and set:
1. **`MONGODB_URI`**: Your MongoDB Atlas connection string (make sure Atlas **Network Access** allows your IP) or `mongodb://127.0.0.1:27017/reachly`.
2. **`TEST_RECIPIENT`**: Your own email address (or Ethereal address). All test sends go **only** here.
3. **`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`**: Paste from [ethereal.email/create](https://ethereal.email/create) (recommended for testing; returns a live preview URL in the UI) or your Gmail App Password.

### Step 3: Validate & seed the database *(optional — auto-seeds on first boot)*
On an empty database, starting `/server` automatically seeds [data/startups.json](data/startups.json) (`20` Indian startups and `20` founders). You can also validate and re-seed manually anytime from the repo root:

```bash
npm run validate
npm run seed
```

### Step 4: Start backend and frontend
Open **two terminals** from the repo root:

```bash
# Terminal 1 — Express API (http://localhost:5000)
cd server
npm run dev
```

```bash
# Terminal 2 — React + Vite UI (http://localhost:5173)
cd client
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## Architecture & How It Works

```text
React UI (/client, port 5173)
   │  Vite proxies /api/* -> http://localhost:5000 (or VITE_API_URL in prod)
   ▼
Express API (/server, port 5000)
   ├── routes/profile.js      ──▶ services/cvParser.js (pdf-parse + regex + dictionaries)
   ├── routes/matches.js      ──▶ services/matcher.js (pure weighted overlap scorer)
   ├── routes/contacts.js     ──▶ MongoDB (Contact + Startup + match score)
   ├── routes/emailFinder.js  ──▶ services/emailFinder.js + discovery/providerDetect.js (Node dns MX + SPF)
   ├── routes/email.js        ──▶ services/emailDrafter.js (template / optional Ollama) + services/mailer.js (TEST_RECIPIENT only)
   └── routes/outreach.js     ──▶ MongoDB (Outreach tracker CRUD)
```

---

## Repository Guide

| Path | What It Contains |
| --- | --- |
| [client/src/config.js](client/src/config.js) | Single `APP_NAME = "Reachly"` constant for easy rebranding |
| [client/src/styles/tokens.css](client/src/styles/tokens.css) | Design tokens (indigo primary, neutral 50–900 scale, Inter typography, dark-mode variables) |
| [client/src/styles/ui.css](client/src/styles/ui.css) | Layout shell, stepper, responsive breakpoints (`1280px` / `768px` / `360px`), and component CSS |
| [client/src/components/Layout.jsx](client/src/components/Layout.jsx) | Left sidebar, mobile drawer, theme toggle, 3-step flow indicator, live API status card |
| [client/src/components/ui/](client/src/components/ui/index.js) | Reusable UI primitives (`Button`, `Card`, `Badge`, `Input`, `Tabs`, `Table`, `Toast`, `Skeleton`, `Avatar`, `CircularMeter`, `Tooltip`, etc.) |
| [client/src/pages/](client/src/pages/) | All 6 pages: `ProfilePage`, `MatchesPage`, `ContactProfilePage`, `EmailReviewPage`, `TrackerPage`, `AddCompanyPage` |
| [server/index.js](server/index.js) | Express app setup, CORS, `/api/health`, auto-seed hook, error handler |
| [server/models/](server/models/) | Mongoose schemas (`Startup`, `Contact`, `UserProfile`, `Outreach`) |
| [server/routes/](server/routes/) | Thin REST route handlers |
| [server/services/cvParser.js](server/services/cvParser.js) | Deterministic PDF & text fact extractor |
| [server/services/matcher.js](server/services/matcher.js) | Pure weighted matching engine (`MATCH_WEIGHTS` config at top of file) |
| [server/services/discovery/providerDetect.js](server/services/discovery/providerDetect.js) | DNS MX + SPF TXT mail provider detector (`google_workspace`, `microsoft_365`, `zoho`, `other`, `none`) |
| [server/services/emailFinder.js](server/services/emailFinder.js) | Pattern generator + evidence scorer (`Found` / `Likely` / `Guess`) + disabled SMTP stub |
| [server/services/emailDrafter.js](server/services/emailDrafter.js) | Shared-fact `<120`-word template drafter + optional Ollama polish (`USE_LLM=false` default) |
| [server/services/mailer.js](server/services/mailer.js) | Nodemailer wrapper hardcoded to deliver only to `TEST_RECIPIENT` |
| [server/tests/services.test.js](server/tests/services.test.js) | Unit tests using Node's built-in `node --test` runner |
| [data/startups.json](data/startups.json) | Curated dataset of 20 real Indian startups & founders across 12 domains (4 in Hyderabad) |
| [scripts/validate-data.js](scripts/validate-data.js) | Validates required fields, `https://` URLs, domain coverage, and zero `@` leaks |
| [scripts/evaluate.js](scripts/evaluate.js) | Leave-one-out pattern inference evaluator; writes [docs/evaluation-report.md](docs/evaluation-report.md) |
| [docs/](docs/) | Methodology draft ([methodology-doc-draft.md](docs/methodology-doc-draft.md)), architecture, email-finding, UI, and evaluation notes |

---

## API Endpoints

| Method & Path | Purpose |
| --- | --- |
| `GET /api/health` | Returns DB status, seeded counts, and safe config flags |
| `GET /api/profile` | Returns the saved user profile (or `null`) |
| `POST /api/profile/parse` | Accepts PDF (`multipart/form-data` field `cv`) or `{ text }`; returns extracted facts |
| `POST /api/profile` | Saves the user-edited profile |
| `GET /api/matches` | Returns ranked contacts with `score` and human-readable `reasons[]` |
| `GET /api/contacts` | Lists all seeded contacts |
| `GET /api/contacts/:id` | Returns full founder details, startup summary, and match overlap |
| `GET /api/email-finder/:contactId` | Returns detected mail provider, MX status, and candidate patterns with `confidence` & `evidence[]` |
| `POST /api/email/draft` | Body `{ contactId }`; returns fact-grounded `subject`, `body`, and `reasons` |
| `POST /api/email/send-test` | Body `{ contactId, subject, body }`; sends **only** to `TEST_RECIPIENT` and logs Outreach (`status: "sent"`) |
| `GET /api/outreach` | Lists outreach records enriched with contact details |
| `POST /api/outreach` | Saves a draft outreach record (`status: "drafted"`) |
| `PATCH /api/outreach/:id` | Updates `status` (`drafted` \| `sent` \| `replied` \| `no_reply`) and `notes` |

---

## Environment Variables

| Variable | Required | Default / Example | Description |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | Express server port |
| `CLIENT_URL` | Yes | `http://localhost:5173` | Allowed CORS origin |
| `MONGODB_URI` | Yes | `mongodb://127.0.0.1:27017/reachly` | MongoDB Atlas or local URI |
| `TEST_RECIPIENT` | For sending | `your-own-email@example.com` | Only inbox allowed to receive test emails |
| `SMTP_HOST` | For sending | `smtp.ethereal.email` | SMTP server host |
| `SMTP_PORT` | For sending | `587` | SMTP port (`587` or `465`) |
| `SMTP_USER` | For sending | — | SMTP username |
| `SMTP_PASS` | For sending | — | SMTP password / Gmail App Password |
| `SMTP_FROM` | No | `outreach-tool@example.com` | Sender header |
| `USE_LLM` | No | `false` | Set `true` only if running local Ollama |
| `OLLAMA_URL` | No | `http://localhost:11434` | Local Ollama endpoint |
| `OLLAMA_MODEL` | No | `llama3.2` | Local Ollama model |
| `VITE_API_URL` | Prod only | — | Render backend URL for Vercel builds (unset locally) |

---

## Scripts & Verification

Run from the **project root**:
```bash
npm run validate   # Validate data/startups.json schema, URLs, and domain coverage
npm run seed       # Sync data/startups.json into MongoDB
npm run evaluate   # Run email pattern inference check and update docs/evaluation-report.md
npm test           # Run backend unit tests (node --test)
```

Production frontend build check:
```bash
cd client && npm run build
```

---

## Dependencies (All Open-Source, Zero Paid Keys)

- **Server ([server/package.json](server/package.json)):** `express`, `mongoose`, `dotenv`, `cors`, `multer`, `pdf-parse`, `nodemailer`
- **Client ([client/package.json](client/package.json)):** `react`, `react-dom`, `react-router-dom`, `lucide-react`, `vite`, `@vitejs/plugin-react`

---

## Free Hosting Deployment (Optional)

### Backend on Render (Free Web Service)
1. Create a Web Service connected to your forked GitHub repo (or use [render.yaml](render.yaml)):
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
2. Add your `.env` variables in Render Dashboard (`MONGODB_URI`, `CLIENT_URL`, `TEST_RECIPIENT`, `SMTP_*`, `USE_LLM=false`).

### Frontend on Vercel (Hobby Free Tier)
1. Import the repo in Vercel with **Root Directory** set to `client` (Framework Preset: **Vite**; [client/vercel.json](client/vercel.json) handles SPA routing).
2. Add `VITE_API_URL=https://<your-render-app>.onrender.com` and deploy.
3. Update `CLIENT_URL` on Render to your final `https://<your-app>.vercel.app` URL.
