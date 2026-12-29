import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const apiTarget = `http://localhost:${process.env.PORT ?? 8080}`;

export default defineConfig({
  root: "src/client",
  plugins: [react()],
  build: { outDir: "../../dist", emptyOutDir: true },
  server: { port: 5173, proxy: { "/api": apiTarget, "/healthz": apiTarget } },
});
