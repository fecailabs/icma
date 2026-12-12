export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window

const fallbackBoard = "http://127.0.0.1:8787"

export const boardOrigin = import.meta.env.DEV ? "" : import.meta.env.VITE_ICMA_BOARD || (isTauri ? fallbackBoard : "")

export function boardUrl(path) {
  return boardOrigin + path
}

export async function invoke(cmd, args) {
  if (!isTauri) return null
  const core = await import("@tauri-apps/api/core")
  return core.invoke(cmd, args)
}
