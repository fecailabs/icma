import React from "react"
import { useShell } from "./shell.js"
import { countBy } from "./useBoardState.js"
import { isTauri } from "./platform.js"
import { catalog, hasPanel } from "./registry.js"

export default function StatusBar() {
  const { project, board } = useShell()
  const t = countBy(board.tasks, "status")
  const f = countBy(board.findings, "status")
  const mounted = catalog.filter((p) => hasPanel(p.id)).length
  return (
    <footer className="flex h-6 items-center gap-4 border-t border-border bg-surface px-3 font-mono text-[11px] text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className={`size-1.5 rounded-full ${board.status === "live" ? "bg-ok" : "bg-destructive"}`} />
        {board.status === "live" ? "icma board bağlı" : "icma board yok · icma serve"}
      </span>
      <span>proje: {project}</span>
      <span>
        açık {t.open || 0} · claimed {t.claimed || 0} · done {t.done || 0}
      </span>
      <span>confirmed {f.confirmed || 0}</span>
      <span className="ml-auto text-primary">
        panel {mounted}/{catalog.length} · {isTauri ? "tauri" : "web"}
      </span>
    </footer>
  )
}
