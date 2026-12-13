import * as React from "react"
import { cn } from "@/lib/utils"

const ScrollArea = React.forwardRef(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("icma-scroll min-h-0 overflow-auto", className)} {...props} />
))
ScrollArea.displayName = "ScrollArea"

export { ScrollArea }
