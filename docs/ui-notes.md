# UI Design System & Frontend Architecture Notes

## 1. Design Tokens & Visual Language
All visual tokens live in one stylesheet ([tokens.css](file:///c:/Proofr/client/src/styles/tokens.css)):
- **Brand & Palette:** Indigo primary (`#4F46E5`) paired with a 50–900 neutral grey scale and semantic green/amber/red/blue tokens. Light mode is default, with an optional dark mode toggle stored in `localStorage`.
- **Typography:** Google Fonts **Inter** (`400`, `500`, `600`, `700`) with a concise hierarchy (`28px/600` page title, `18px/600` section title, `14px/400` body, `12px/500` caption, `1.5` line-height).
- **Spacing, Radii & Depth:** `4–48px` spacing scale, `10px` card radius, `8px` button/input radius, `999px` pill radius, and subtle elevation (`0 1px 2px rgba(0,0,0,.05)` with hover lift on interactive cards).
- **Motion & Accessibility:** `160ms` cubic-bezier hover/focus transitions, subtle page-enter fade, and `@media (prefers-reduced-motion: reduce)` override.

## 2. Reusable Component Primitives (`client/src/components/ui/`)
A lightweight, dependency-free (besides `lucide-react` icons) primitive library keeps every screen consistent without paid UI frameworks:
- `Button`, `Card`, `Badge`, `Input`, `Textarea`, `Select`, `Tabs`, `Table`, `Modal`, `Toast` (`aria-live="polite"`), `Skeleton`, `EmptyState`, `Avatar` (initials), `ProgressBar` / `CircularMeter`, and `Tooltip`.

## 3. Layout & User-Flow Decisions
- **Single-constant branding:** `APP_NAME = "Reachly"` lives in [config.js](file:///c:/Proofr/client/src/config.js) so rebranding updates the sidebar, mobile bar, and `document.title` in one place.
- **3-step progress bar:** Top stepper (`1. Profile` → `2. Matches` → `3. Email`) gives constant spatial orientation across the outreach workflow.
- **Responsive breakpoints (`1280px` / `768px` / `360px`):**
  - Left sidebar collapses into a sticky top bar + drawer under `768px`.
  - Two-column grids (`Profile`, `Matches`, `Email review`) stack cleanly to one column.
  - The `Tracker` data table switches to stacked mobile cards under `768px` so there is no awkward horizontal scrolling on `360px` viewports.

## 4. Safety & Honesty UI Choices
- **Locked recipient in Email Review:** The `To` field renders as a read-only container with a lock icon and tooltip explaining server-side `TEST_RECIPIENT` enforcement; no editable `To` input exists anywhere in the UI.
- **Email pattern provenance:** Candidate patterns display `Found` (green), `Likely` (amber), or `Guess` (grey) badges alongside a single domain MX status pill and an explicit disclaimer that patterns are never used for sending.
- **Add Company screen without backend changes:** Respects the strict no-scraping and unchanged-API constraints by checking existing seeded records (`GET /api/contacts`), running live MX checks via `GET /api/email-finder/:contactId` for seeded domains, generating pattern previews + copyable `data/startups.json` templates for new domains, and visualizing live domain/city coverage.
