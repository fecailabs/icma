import * as React from "react"
import { cn } from "@/lib/utils"

function Tooltip({ label, side = "right", children, className }) {
  return (
    <span className={cn("group/tip relative inline-flex", className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-50 whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-[11px] text-popover-foreground opacity-0 shadow-lg transition-opacity delay-300 group-hover/tip:opacity-100",
          side === "right" && "left-full top-1/2 ml-2 -translate-y-1/2",
          side === "bottom" && "left-1/2 top-full mt-2 -translate-x-1/2"
        )}
      >
        {label}
      </span>
    </span>
  )
}

export { Tooltip }
