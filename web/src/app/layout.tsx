import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/toast";
import { THEME_SCRIPT } from "@/lib/theme";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Wisp: AI support from your own docs", template: "%s · Wisp" },
  description:
    "Upload your documentation, get a support chatbot that answers on your website, shows where each answer comes from, and brings in a person when it can't help.",
};

// The browser's own bar takes the colour of the wallpaper (the theme button keeps it in step with the chosen theme).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#d3dffa" },
    { media: "(prefers-color-scheme: dark)", color: "#070d1f" },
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
