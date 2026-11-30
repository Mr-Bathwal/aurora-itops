// =====================================================================================
// FILE: ui/sonner.tsx  -  THE TOAST HOST (Sonner): <Toaster /> themed to the app tokens; mounted
// once in the layout, toasts are fired with toast.success(...) etc.
// =====================================================================================
// KEYWORDS: sonner Toaster, next-themes useTheme (light/dark/system), custom icons (lucide-react),
// CSS variables (--normal-bg etc.) mapped to our popover colours, `as React.CSSProperties` cast for
// custom properties.
// CROSS-Q: WHY sonner and not a hand-rolled toast?  A: stacking, auto-dismiss, promise toasts and
// accessibility are already solved.
"use client"

// next-themes: reads the current theme so toasts match.
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheck, Info, TriangleAlert, CircleX, Loader2 } from "lucide-react"

// Toaster: all Sonner props are forwarded.
const Toaster = ({ ...props }: ToasterProps) => {
  // Current theme (defaults to 'system').
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      // Icons for each toast type.
      icons={{
        success: (
          <CircleCheck size={16} />
        ),
        info: (
          <Info size={16} />
        ),
        warning: (
          <TriangleAlert size={16} />
        ),
        error: (
          <CircleX size={16} />
        ),
        loading: (
          <Loader2 className="animate-spin" size={16} />
        ),
      }}
      // Map Sonner's CSS variables to our design tokens (popover colours, border, radius).
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      // Extra class on each toast for global CSS tweaks.
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
