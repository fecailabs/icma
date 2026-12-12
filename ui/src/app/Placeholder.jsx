import React from "react"
import { Badge } from "@/components/ui/badge"
import { useShell } from "./shell.js"

const tone = { open: "default", claimed: "warn", done: "ok", failed: "destructive", blocked: "destructive" }

export default function Placeholder({ def }) {
  const shell = useShell()
  const task = shell?.board.tasks.find((t) => t.id === def.task)
  const Icon = def.icon
  return (
    <div className="grid h-full place-items-center bg-panel-2 p-6">
      <div className="flex max-w-sm flex-col items-center gap-3 text-center">
        <div className="grid size-11 place-items-center rounded-xl border border-border-strong bg-panel text-primary">
          <Icon size={20} />
        </div>
        <div className="font-mono text-sm font-semibold text-foreground">{def.title}</div>
        <div className="text-xs leading-relaxed text-muted-foreground">
          Bu panel henüz takılmadı. <span className="font-mono text-foreground">ui/src/panels/{def.id}/index.js</span> default
          bir React bileşeni export ettiğinde burada görünür.
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <Badge variant="primary">{def.owner}</Badge>
          <Badge>#{def.task}</Badge>
          {task && <Badge variant={tone[task.status] || "default"}>{task.claimedBy ? `${task.status} · ${task.claimedBy}` : task.status}</Badge>}
        </div>
      </div>
    </div>
  )
}
