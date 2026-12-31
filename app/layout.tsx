import type { Metadata } from "next";
import NavSplashCleaner from "@/components/NavSplashCleaner";
import AppearanceBoot from "@/components/AppearanceBoot";
import DemoPresence from "@/components/DemoPresence";
import { LocaleProvider } from "@/lib/i18n/LocaleProvider";
import "./fonts.css";
import "./globals.css";

/* The faces, all in app/fonts.css and served by us (public/fonts/v1).
   Inter is the interface: neutral at small sizes with a tall x-height. Source
   Serif 4 gives titles and prose a bookish counterpart, and JetBrains Mono keeps
   numeric labels monospaced. Before them it was the IBM Plex trio, which made
   the app read as somebody else's AI product.

   Note text is Calibri. Windows has it; iPads and Macs without Office do not,
   so Carlito, its free, metric-identical twin, stands in, and a note lays out
   the same on every device.

   The hands are offered per selection in the editor toolbar. --font-hand stays
   Caveat: saved notes carry the literal string "var(--font-hand), ..." in their
   textStyle mark, so repointing it would restyle existing handwriting. Comic
   Neue backs up Comic Sans, which iPadOS does not have. */
const PRELOAD = ["inter-latin", "source-serif-4-latin"];

export const metadata: Metadata = {
  title: "TafsirLab",
  description: "Collaborative Quranic research workspace",
  /* The black T in every tab, as on the launch page. Without these the app's
     pages showed the browser's generic globe. Every layout and page below
     inherits them. */
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* On every page, so they are asked for before the stylesheet is read. */}
        {PRELOAD.map((f) => (
          <link key={f} rel="preload" href={`/fonts/v1/${f}.woff2`} as="font" type="font/woff2" crossOrigin="" />
        ))}
        {/* Scheherazade New: the fallback while the King Fahd face (public/fonts)
            loads. Amiri Quran went when all Arabic moved to that face. */}
        <link
          href="https://fonts.googleapis.com/css2?family=Scheherazade+New:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        className="tl-fonts"
        style={{ fontFamily: "var(--font-sans), system-ui, sans-serif" }}
      >
        <LocaleProvider>
          <NavSplashCleaner />
          <AppearanceBoot />
          <DemoPresence />
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
