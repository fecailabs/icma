import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10.5px] leading-none",
  {
    variants: {
      variant: {
        default: "border-border text-muted-foreground",
        primary: "border-primary/40 text-primary bg-primary/10",
        ok: "border-ok/40 text-ok bg-ok/10",
        warn: "border-warn/40 text-warn bg-warn/10",
        destructive: "border-destructive/40 text-destructive bg-destructive/10",
      },
    },
    defaultVariants: { variant: "default" },
  }
)

function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
