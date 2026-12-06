// In local development, Vite proxies "/api" to http://localhost:5000.
// In production (Vercel), set VITE_API_URL to your Render backend URL (no trailing slash).
const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

/**
 * Shared fetch helper so all screens handle JSON parsing and API errors consistently.
 */
export async function apiRequest(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const response = await fetch(url, options);

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : { error: await response.text() };

  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }

  return data;
}
