# Reachly — Cold-Email Outreach Tool for Indian Startups

A full-stack cold-email outreach tool inspired by **Mapped**, adapted for reaching out to founders of startups in India using a curated public dataset.

## Key Safety & Frugality Guarantees
- **Zero paid APIs or API keys required:** Built entirely with open-source packages (`express`, `mongoose`, `pdf-parse`, `multer`, `nodemailer`, Node `dns.resolveMx`, React + Vite, `lucide-react`) and free hosting tiers.
- **No web scraping:** Startup and founder records come strictly from [data/startups.json](data/startups.json).
- **Test-inbox only:** `POST /api/email/send-test` ignores any recipient sent by the client and **always** sends exclusively to `TEST_RECIPIENT` configured on the server.
- **No LLM required:** CV parsing uses `pdf-parse`, skills/interests dictionaries, and regex; email drafting uses fact-grounded templates (`USE_LLM=false` by default, with optional local Ollama fallback).
- **No secrets in repo:** `.env` is excluded in `.gitignore`; only `.env.example` is committed.

---

## Folder Structure

```text
/client                 React + Vite + React Router frontend (Vercel target)
  /src/components/ui    Reusable design-system primitives (Button, Card, Table, Tabs, etc.)
  /src/pages            6 screens: Profile, Matches, Contact Profile, Email Review, Tracker, Add Company
  /src/styles           Design tokens (tokens.css) and component/layout CSS (ui.css)
/server                 Node.js + Express + Mongoose API (Render target)
  /models               Mongoose schemas (Startup, Contact, UserProfile, Outreach)
  /routes               Express routes (profile, matches, contacts, email, outreach, emailFinder)
  /services             Business logic (cvParser, matcher, emailFinder, emailDrafter, mailer)
  /tests                Node built-in unit tests (services.test.js)
  /utils                env loader, db connection, seed script, validators
/data/startups.json     Curated dataset of 20 Indian startups & founders across 12 domains
/scripts/validate-data.js  Validates schema, https:// URLs, domain coverage, and zero "@" leaks
/docs                   Methodology draft and technical notes
```

---

## Dependencies Added & Why

### Server (`/server/package.json`)
| Package | Purpose | Paid Key Needed? |
| --- | --- | --- |
| `express` | HTTP API server and routing | No |
| `mongoose` | MongoDB ODM for schemas and queries | No |
| `dotenv` | Loads `.env` variables into `server/utils/env.js` | No |
| `cors` | Allows React client origin to call Express API | No |
| `multer` | Handles PDF uploads in memory (`POST /api/profile/parse`) | No |
| `pdf-parse` | Extracts raw text from uploaded PDF CVs locally | No |
| `nodemailer` | Sends test emails over SMTP (Ethereal or Gmail App Password) | No |

### Client (`/client/package.json`)
| Package | Purpose | Paid Key Needed? |
| --- | --- | --- |
| `react` / `react-dom` | UI rendering | No |
| `react-router-dom` | Client-side navigation across screens | No |
| `lucide-react` | Open-source MIT UI icons | No |
| `vite` / `@vitejs/plugin-react` | Dev server, `/api` proxy, and production build | No |

---

## Environment Variables

Copy `.env.example` to `.env` at the project root (never commit `.env`):

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No (`5000`) | Express server port |
| `CLIENT_URL` | Yes | Allowed CORS origin (`http://localhost:5173` locally, Vercel URL in prod) |
| `MONGODB_URI` | Yes | MongoDB Atlas free M0 connection string (or local MongoDB URI) |
| `TEST_RECIPIENT` | Yes for send | Your own inbox address; **all** test emails go only here |
| `SMTP_HOST` | Yes for send | SMTP host (e.g. `smtp.ethereal.email` or `smtp.gmail.com`) |
| `SMTP_PORT` | Yes for send | SMTP port (`587` for STARTTLS, `465` for SSL) |
| `SMTP_USER` | Yes for send | SMTP username |
| `SMTP_PASS` | Yes for send | SMTP password / Gmail App Password |
| `SMTP_FROM` | No | Sender address header |
| `USE_LLM` | No (`false`) | Set `"true"` only if running local Ollama |
| `OLLAMA_URL` | No | Local Ollama URL (`http://localhost:11434`) |
| `OLLAMA_MODEL` | No | Local Ollama model (`llama3.2`) |

Frontend (Vercel production only):
- `VITE_API_URL`: Your deployed Render backend URL (no trailing slash). Leave unset locally so Vite proxies `/api` to `http://localhost:5000`.

---

## Local Setup, Validation, Seeding & Tests

### 1. Install dependencies
```bash
cd server && npm install
cd ../client && npm install
```

### 2. Configure `.env`
```bash
cp .env.example .env
```
Fill in `MONGODB_URI`, `TEST_RECIPIENT`, and SMTP credentials (for quick testing, create a free inbox at [ethereal.email/create](https://ethereal.email/create)).

### 3. Validate & seed the database
> Note: On a fresh fork with an empty database, starting `/server` automatically seeds `data/startups.json` on first boot. Run the commands below anytime you edit `data/startups.json`:

```bash
# From repo root: validate data/startups.json and sync MongoDB
npm run validate
npm run seed
```

### 4. Run unit tests, inference evaluation & build check
```bash
# From repo root
npm test
npm run evaluate

# Client production build
cd client && npm run build
```

### 5. Start locally
```bash
# Terminal 1
cd server
npm run dev

# Terminal 2
cd client
npm run dev
```
Open `http://localhost:5173`.

---

## Deploying for Free (Render + Vercel)

### Backend on Render (Free Web Service)
1. Push your repo to GitHub (verify `.env` is NOT committed).
2. Create a Web Service on Render (or use `render.yaml`):
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Set env vars in Render Dashboard: `MONGODB_URI`, `CLIENT_URL` (your Vercel URL), `TEST_RECIPIENT`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `USE_LLM=false`.

### Frontend on Vercel (Hobby Free Tier)
1. Import the repo in Vercel with **Root Directory** set to `client` (Framework: Vite).
2. Add `VITE_API_URL=https://<your-render-app>.onrender.com`.
3. Deploy (`client/vercel.json` handles SPA rewrites for React Router routes), then update `CLIENT_URL` on Render to your final Vercel URL.
