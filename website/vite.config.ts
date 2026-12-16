import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Hosted builds can supply the deployment path.
  base: process.env.SITE_BASE || "/",
  plugins: [react()],
  server: {
    port: 5175,
    strictPort: false,
  },
});
