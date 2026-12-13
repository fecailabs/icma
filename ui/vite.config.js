import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwind from "@tailwindcss/vite"
import { fileURLToPath, URL } from "node:url"

const host = process.env.TAURI_DEV_HOST
const board = process.env.ICMA_BOARD || "http://127.0.0.1:8787"

export default defineConfig({
  plugins: [react(), tailwind()],
  clearScreen: false,
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  envPrefix: ["VITE_", "TAURI_ENV_"],
  server: {
    host: host || "127.0.0.1",
    port: 5311,
    strictPort: true,
    hmr: host ? { protocol: "ws", host, port: 5312 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
    proxy: { "/api": { target: board, changeOrigin: true } },
  },
  build: {
    target: process.env.TAURI_ENV_PLATFORM === "windows" ? "chrome105" : "safari15",
    minify: process.env.TAURI_ENV_DEBUG ? false : "esbuild",
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
    chunkSizeWarningLimit: 4000,
  },
})
