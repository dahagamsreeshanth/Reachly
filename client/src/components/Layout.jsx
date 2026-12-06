import { useEffect, useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import {
  Building2,
  Check,
  ClipboardList,
  Mail,
  Menu,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  X
} from "lucide-react";
import { APP_NAME, APP_TAGLINE } from "../config";
import { apiRequest } from "../api";
import { Badge } from "./ui";

const NAV_ITEMS = [
  { to: "/", label: "Profile", icon: User, end: true },
  { to: "/matches", label: "Matches", icon: Sparkles },
  { to: "/review", label: "Email review", icon: Mail },
  { to: "/tracker", label: "Tracker", icon: ClipboardList },
  { to: "/add-company", label: "Add company", icon: Building2 }
];

const FLOW_STEPS = [
  { step: 1, label: "Profile", to: "/" },
  { step: 2, label: "Matches", to: "/matches" },
  { step: 3, label: "Email", to: "/review" }
];

function getActiveFlowStep(pathname) {
  if (pathname === "/") return 1;
  if (pathname.startsWith("/matches") || pathname.startsWith("/contacts")) return 2;
  if (pathname.startsWith("/review")) return 3;
  return 0;
}

export default function Layout({ children }) {
  const { pathname } = useLocation();
  const [health, setHealth] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem("reachly_theme") || "light");

  useEffect(() => {
    document.title = `${APP_NAME} — Indian Startup Outreach`;
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("reachly_theme", theme);
  }, [theme]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    apiRequest("/api/health")
      .then((data) => setHealth(data))
      .catch(() => setHealth({ ok: false, dbStatus: "unreachable" }));
  }, []);

  const activeStep = getActiveFlowStep(pathname);
  const logoLetter = APP_NAME.charAt(0).toUpperCase();

  function renderNavLinks() {
    return (
      <nav className="shell-nav" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `shell-nav-item ${isActive ? "active" : ""}`}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    );
  }

  function renderStatusCard() {
    const isOk = Boolean(health && health.ok);
    const statusText = health ? (isOk ? "Connected" : health.dbStatus || "Offline") : "Checking...";

    return (
      <div className="shell-status-card">
        <div className="shell-status-row">
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontWeight: 500 }}>
            <span className={`status-dot ${isOk ? "status-dot-ok" : "status-dot-err"}`} />
            API: {statusText}
          </span>
          {health?.counts && (
            <span>
              {health.counts.contacts} / {health.counts.startups}
            </span>
          )}
        </div>
        {health?.counts && (
          <div style={{ color: "var(--text-muted)" }}>
            {health.counts.contacts} founders • {health.counts.startups} startups
          </div>
        )}
        <div>
          <Badge variant="primary">
            <ShieldCheck size={12} aria-hidden="true" />
            Test-send mode
          </Badge>
        </div>
      </div>
    );
  }

  return (
    <div className="shell">
      {/* Desktop Sidebar */}
      <aside className="shell-sidebar">
        <div className="shell-brand">
          <Link to="/" className="shell-brand-link">
            <span className="shell-logo" aria-hidden="true">
              {logoLetter}
            </span>
            <div>
              <div className="shell-brand-name">{APP_NAME}</div>
              <div className="shell-brand-sub">{APP_TAGLINE}</div>
            </div>
          </Link>
          <button
            type="button"
            className="ui-btn ui-btn-ghost ui-btn-sm"
            style={{ padding: "0 6px" }}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>

        {renderNavLinks()}
        {renderStatusCard()}
      </aside>

      {/* Mobile Top Bar & Drawer */}
      <header className="shell-mobile-bar">
        <Link to="/" className="shell-brand-link">
          <span className="shell-logo" aria-hidden="true">
            {logoLetter}
          </span>
          <span className="shell-brand-name">{APP_NAME}</span>
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <Badge variant="primary">Test-send</Badge>
          <button
            type="button"
            className="ui-btn ui-btn-ghost ui-btn-sm"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            type="button"
            className="ui-btn ui-btn-secondary ui-btn-sm"
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="shell-mobile-drawer">
          {renderNavLinks()}
          {renderStatusCard()}
        </div>
      )}

      {/* Main Content Area */}
      <div className="shell-main-wrap">
        <main className="shell-main page-enter" key={pathname}>
          {activeStep > 0 && (
            <nav className="flow-stepper" aria-label="Outreach flow progress">
              {FLOW_STEPS.map((item, idx) => {
                const isActive = item.step === activeStep;
                const isComplete = item.step < activeStep;
                return (
                  <div
                    key={item.step}
                    style={{
                      display: "contents"
                    }}
                  >
                    <Link
                      to={item.to}
                      className={`flow-step ${isActive ? "is-active" : ""} ${
                        isComplete ? "is-complete" : ""
                      }`}
                    >
                      <span className="flow-step-num" aria-hidden="true">
                        {isComplete ? <Check size={12} /> : item.step}
                      </span>
                      <span>
                        {item.step}. {item.label}
                      </span>
                    </Link>
                    {idx < FLOW_STEPS.length - 1 && <span className="flow-divider" aria-hidden="true" />}
                  </div>
                );
              })}
            </nav>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
