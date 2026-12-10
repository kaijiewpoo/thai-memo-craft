import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
// GitHub Pages serves the app under /thai-memo-craft/ (set by the deploy workflow)
// แบบองค์กร: `--mode org` อ่าน .env.org แล้ว build ลง server/pb_public ให้ PocketBase เสิร์ฟ
export default defineConfig(({ mode }) => ({
  base: process.env.BASE_PATH || "/",
  server: {
    host: "::",
    port: mode === "org" ? 8081 : 8080,
  },
  build: mode === "org" ? { outDir: "server/pb_public", emptyOutDir: true } : undefined,
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
