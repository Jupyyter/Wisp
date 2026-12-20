import { Scroll } from "@/components/app/panes";

/** A chatbot's settings: pages of cards that scroll together. */
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <Scroll>{children}</Scroll>;
}
