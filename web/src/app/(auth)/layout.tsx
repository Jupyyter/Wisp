import { SmallShell } from "@/components/site-shell";

/** Sign-in, sign-up, invite and password pages. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <SmallShell>{children}</SmallShell>;
}
