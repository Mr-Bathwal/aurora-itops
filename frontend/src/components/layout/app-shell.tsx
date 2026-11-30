// FILE: src/components/layout/app-shell.tsx - THE PAGE FRAME AROUND EVERY ROUTE: navbar +
// <main>{children}</main> + footer + the search overlay (+ the Ctrl/Cmd+K shortcut).
// KEYWORDS: layout composition, children prop, global keyboard shortcut (document keydown) with
// cleanup, lifting state up (searchOpen lives here because both the navbar button and the shortcut
// open it), key-based reset.
// 'use client': state and a global key listener.
"use client";

// ReactNode = the type for 'anything renderable' (used for children).
import { useEffect, useState, type ReactNode } from "react";
// Top bar.
import { Navbar } from "@/components/layout/navbar";
// Search modal.
import { SearchOverlay } from "@/components/layout/search-overlay";
// Footer.
import { Footer } from "@/components/layout/footer";
// Installs the global mouse-follow glow for `.spot` cards.
import { useSpotlight } from "@/hooks/use-spotlight";

// AppShell wraps the active page (`children`).
export function AppShell({ children }: { children: ReactNode }) {
  // Calling the hook installs its document-level mousemove listener for the whole app.
  useSpotlight();
  // searchOpen: owned HERE so the navbar button AND the keyboard shortcut can both toggle it
  // (lifting state up).
  const [searchOpen, setSearchOpen] = useState(false);

  // Effect: register the shortcut once.
  useEffect(() => {
    function handleKeydown(e: KeyboardEvent) {
      // Ctrl+K (Windows/Linux) or Cmd+K (Mac): `metaKey || ctrlKey` plus the 'k' key.
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        // preventDefault stops the browser's own Ctrl+K behaviour (e.g. focusing the address bar).
        e.preventDefault();
        // Toggle the overlay (functional update so it is always correct).
        setSearchOpen((o) => !o);
      }
    }
    // Listen on the document so it works wherever focus is.
    document.addEventListener("keydown", handleKeydown);
    // Cleanup: remove the listener on unmount.
    return () => document.removeEventListener("keydown", handleKeydown);
  }, []);

  // WHY no global WebGL background any more (cross-Q, see the note): it showed through the hero as
  // a drift of cyan specks that clashed with the star field; each section now owns its own
  // background.
  // No sitewide WebGL wash any more. It was a second, animated, cyan-tinted atmosphere
  // sitting behind every section's own backdrop — on the hero it showed through as a drift
  // of cyan specks that had nothing to do with the star field in front of it. Sections own
  // their own background now.
  // RENDER: a full-height flex column so the footer sits at the bottom even on short pages
  // (`flex-1` on main fills the space).
  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Navbar; its search button calls setSearchOpen(true). */}
      <Navbar onOpenSearch={() => setSearchOpen(true)} />
      {/* pb-36 is the whole gap above the footer now that the footer carries none itself —
          the 64px this used to be plus the 80px that lived on the footer. Band-based pages
          cancel it with a matching -mb-36 on their last band. */}
      {/* Main content area: centred, max width, bottom padding that creates the gap above */}
      {/* the footer. */}
      <main className="relative z-1 mx-auto w-full max-w-screen-2xl flex-1 px-7 py-8 pb-36">
        {children}
      </main>
      {/* Footer. */}
      <Footer />
      {/* SearchOverlay. WHY `key={searchOpen ? 'open' : 'closed'}` (cross-Q): changing the */}
      {/* key REMOUNTS the component each time it opens or closes, which resets its typed */}
      {/* query without any reset code. */}
      <SearchOverlay key={searchOpen ? "open" : "closed"} open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
