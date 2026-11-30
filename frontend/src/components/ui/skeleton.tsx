// FILE: ui/skeleton.tsx - LOADING PLACEHOLDER: a pulsing grey block that you size with className
// (animate-pulse = Tailwind's built-in fade loop). Used while data is loading so the layout doesn't
// jump.
import { cn } from "@/lib/utils"

// Skeleton: a div with a pulse animation; all div props forwarded.
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      // animate-pulse + muted background + rounded corners.
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  )
}

export { Skeleton }
