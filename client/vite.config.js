import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite proxies /api requests to the Express backend during local development.
// In production (Vercel), src/api.js uses VITE_API_URL to point to the Render server.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true
      }
    }
  }
});
