/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  test: { include: ["src/**/*.test.ts"] },
  plugins: [react(), cloudflare({ remoteBindings: false })],
});
