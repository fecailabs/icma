import React, { useEffect, useState } from "react"
import { FolderGit2, Crown } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { configValue } from "./useBoardState.js"
import { useShell } from "./shell.js"

export default function TopBar() {
  const { project, setProject, board } = useShell()
  const [draft, setDraft] = useState(project)
  useEffect(() => setDraft(project), [project])
  const orch = configValue(board.config, "orchestrator") || "—"
  const agents = new Set(board.tasks.filter((t) => t.status === "claimed" && t.claimedBy).map((t) => t.claimedBy))
  const commit = () => {
    const v = draft.trim()
    if (v && v !== project) setProject(v)
    else setDraft(project)
  }
  return (
    <header className="drag-region flex h-[38px] items-center gap-3 border-b border-border bg-gradient-to-b from-surface to-background px-3">
      <div className="font-mono text-sm font-bold tracking-[0.14em] text-primary">
        icmâ <span className="font-normal text-muted-foreground">/ ide</span>
      </div>
      <label className="no-drag flex items-center gap-2 rounded-md border border-border-strong bg-panel px-2 py-1 text-xs">
        <FolderGit2 size={13} className="text-primary" />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          spellCheck={false}
          aria-label="proje"
          className="w-36 bg-transparent font-mono text-foreground outline-none"
        />
      </label>
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Crown size={12} className="text-warn" />
        orchestrator <b className="font-mono font-semibold text-sky">{orch}</b>
      </div>
      <div className="flex-1" />
      <Badge variant={board.status === "live" ? "ok" : board.status === "offline" ? "destructive" : "default"}>
        <span className={`size-1.5 rounded-full ${board.status === "live" ? "bg-ok" : board.status === "offline" ? "bg-destructive" : "bg-dim"}`} />
        {board.status === "live" ? `${agents.size} ajan çalışıyor` : board.status === "offline" ? "board kapalı" : "bağlanıyor"}
      </Badge>
    </header>
  )
}
