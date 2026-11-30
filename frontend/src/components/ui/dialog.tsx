// =====================================================================================
// FILE: ui/dialog.tsx  -  MODAL DIALOG (Base UI Dialog): Dialog (root) / Trigger / Portal / Overlay
// (backdrop) / Content / Header / Footer / Title / Description / Close
// =====================================================================================
// KEYWORDS: Base UI compound primitive (focus trap, Esc to close, aria-modal handled for us),
// Portal (renders at document level), Backdrop with blur, the `render` prop (render the Close as
// our <Button>), showCloseButton option, data-open animation classes, sr-only text for
// accessibility.
// CROSS-Q: WHY a library primitive for modals?  A: focus trapping, scroll lock, Esc/overlay click
// and ARIA roles are easy to get wrong by hand. WHY Portal?  A: the dialog must escape any
// overflow/transform ancestors. WHY `render={<Button .../>}`?  A: the close control keeps Base UI's
// behaviour but looks like our button.
"use client"

import * as React from "react"
// Base UI Dialog parts.
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"

import { cn } from "@/lib/utils"
// Our Button (used to render the close control) and an X icon.
import { Button } from "@/components/ui/button"
import { XIcon } from "lucide-react"

// Thin wrappers: each re-exports a Base UI part with a data-slot attribute (a stable styling hook)
// and forwards all props.
function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

// DialogOverlay: the dimmed, slightly blurred full-screen backdrop behind the dialog.
function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

// DialogContent: the centred popup; `showCloseButton` (default true) adds the X button.
function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
}) {
  return (
    // Portal: mount the dialog at the end of <body>.
    <DialogPortal>
      {/* Backdrop first, then the popup on top. */}
      <DialogOverlay />
      {/* Popup: fixed and centred (top/left 50% + translate -50%), max width, rounded, */}
      {/* animated by data-open/data-closed classes. */}
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          "fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none sm:max-w-sm data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          className
        )}
        {...props}
      >
        {/* The dialog's own content. */}
        {children}
        {/* Optional close button in the top-right corner. */}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            // render={<Button .../>}: render the close control as a ghost icon button.
            render={
              <Button
                variant="ghost"
                className="absolute top-2 right-2"
                size="icon-sm"
              />
            }
          >
            {/* The X icon. */}
            <XIcon
            />
            {/* Screen-reader-only label 'Close' (the icon has no text). */}
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

// DialogHeader: a column for the title and description.
function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  )
}

// DialogFooter: bottom action bar (reverse column on mobile, row from sm); optional Close button.
function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {/* Footer content (the action buttons). */}
      {children}
      {/* Optional outline 'Close' button. */}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          Close
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

// DialogTitle: the accessible title (Base UI links it with aria-labelledby).
function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-base leading-none font-medium",
        className
      )}
      {...props}
    />
  )
}

// DialogDescription: the accessible description (aria-describedby).
function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
