import React from "react"
import { LayoutTemplate } from "lucide-react"
import { catalog, byId } from "./registry.js"
import { Tooltip } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

function RailButton({ icon: Icon, label, active, onClick }) {
  return (
    <Tooltip label={label}>
      <button
        onClick={onClick}
        aria-label={label}
        className={cn(
          "grid size-[34px] cursor-pointer place-items-center rounded-[9px] border border-transparent text-dim transition-colors hover:text-foreground",
          active && "border-border-strong bg-panel text-primary hover:text-primary"
        )}
      >
        <Icon size={17} />
      </button>
    </Tooltip>
  )
}

export default function ActivityRail({ active, onOpen, onReset }) {
  const main = catalog.filter((p) => p.id !== "settings")
  return (
    <nav className="flex flex-col items-center gap-1 border-r border-border bg-surface py-2.5">
      {main.map((p) => (
        <RailButton key={p.id} icon={p.icon} label={p.title} active={active === p.id} onClick={() => onOpen(p.id)} />
      ))}
      <div className="flex-1" />
      <RailButton icon={LayoutTemplate} label="Yerleşimi sıfırla" onClick={onReset} />
      <RailButton icon={byId.settings.icon} label={byId.settings.title} active={active === "settings"} onClick={() => onOpen("settings")} />
    </nav>
  )
}
