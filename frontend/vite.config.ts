import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The port must match CORS_ORIGIN in backend/.env, so never drift to another.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
});
