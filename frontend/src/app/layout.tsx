// =====================================================================================
// FILE: app/layout.tsx  -  THE ROOT LAYOUT (wraps every page)
// =====================================================================================
// KEYWORDS: Next.js App Router root layout, next/font/google (self-hosted fonts, no layout shift,
// CSS variables),
//           metadata export, <html lang>, children prop, providers (TooltipProvider), global UI
// (Toaster, SmoothScroll).
// The layout is a Server Component; the interactive pieces it renders are Client Components.
// Type for the exported metadata.
// SERVER COMPONENT (cross-Q): this root layout has no 'use client', so it renders on the server; it
// can export `metadata` and load fonts. Interactive parts (AppShell, SmoothScroll, Toaster) are
// Client Components imported INTO it.
import type { Metadata } from "next";
// next/font/google downloads and self-hosts fonts at build time (no request to Google at runtime).
// WHY next/font (cross-Q): fonts are downloaded at build time and served from our own domain with
// size-adjust, so there is no layout shift and no third-party request at runtime.
import { Manrope, Inter, JetBrains_Mono } from "next/font/google";
// Global stylesheet: Tailwind and the design tokens.
import "./globals.css";
// AppShell: navbar, page container.
import { AppShell } from "@/components/layout/app-shell";
// SmoothScroll: the Lenis smooth-scrolling setup.
import { SmoothScroll } from "@/components/layout/smooth-scroll";
// Toaster: where the sonner toast notifications render.
import { Toaster } from "@/components/ui/sonner";
// TooltipProvider: shared tooltip timing for every tooltip.
import { TooltipProvider } from "@/components/ui/tooltip";

/** Display face. Manrope replaces Space Grotesk: the reference sets its headlines in it,
 * and at 64px the difference is not subtle — Grotesk's wider apertures and squarer bowls
 * read as technical, Manrope reads as calm, which is the whole tonal difference between
 * what we had and what we are building toward. */
// Display font. `variable` exposes it as the CSS variable --font-manrope, used by Tailwind.
// `variable` option: the font is exposed as a CSS variable so Tailwind's `font-heading` / `font-
// sans` classes can reference it.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

// Body font.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  // 700 added: the reference leans on it for emphasis runs inside body copy.
  weight: ["400", "500", "600", "700"],
});

// Monospace font for code and numbers.
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

// Next.js reads this export to set <title> and the description meta tag for the whole app.
// `metadata` is a Next.js convention: an exported object the framework turns into <title> and
// <meta> tags.
export const metadata: Metadata = {
  title: "IT Ops Assistant Hub",
  description: "Agentic IT operations console",
};

// The root layout. `children` is whatever page is being shown. Readonly<> stops the props object
// being mutated.
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Layout structure: <html> and <body>, theme and font classes, smooth scroll, tooltip provider
  // around AppShell (the navbar and page area), and the toaster. `className` puts all three font
  // CSS variables on <html>; `dark` forces the dark theme; lang='en' is for accessibility.
  // RENDER: html (lang for accessibility; dark class + the three font variables) > body >
  // [SmoothScroll, TooltipProvider > AppShell > page, Toaster].
  return (
    <html lang="en" className={`dark ${manrope.variable} ${inter.variable} ${jetbrainsMono.variable}`}>
      {/* <body> children (the app). */}
      <body className="min-h-screen">
        {/* Installs smooth scrolling (renders nothing). */}
        <SmoothScroll />
        {/* TooltipProvider: one shared tooltip delay (200 ms) for every tooltip in the app. */}
        <TooltipProvider delay={200}>
          {/* AppShell wraps the page content. */}
          <AppShell>{children}</AppShell>
        </TooltipProvider>
        {/* Toaster: the container where sonner toasts appear (bottom-right). */}
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
