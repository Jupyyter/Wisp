import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/toast";
import { THEME_SCRIPT } from "@/lib/theme";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Wisp — AI support from your own docs", template: "%s · Wisp" },
  description:
    "Upload your documentation, get a support chatbot that answers with citations on your website — with human handoff when it matters.",
};

// The top of every page is the night frame, so the browser chrome matches it.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ebe7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0823" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" data-scroll-behavior="smooth" suppressHydrationWarning className={`${fontVariables} h-full`}>
      <head>
        {/* Sets data-theme before first paint (see lib/theme.ts). */}
        {/* Browser extensions often inject their own scripts into <head>; this one runs before hydration, so a mismatch here is harmless. */}
        <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
