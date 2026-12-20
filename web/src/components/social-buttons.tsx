"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type SocialProviderId = "google" | "github";

export const SOCIAL_LABEL: Record<SocialProviderId, string> = { google: "Google", github: "GitHub" };

export function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.95H1.27v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.27a12 12 0 0 0 0 10.78l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.43-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4 3.1C6.22 6.87 8.87 4.76 12 4.76Z" />
    </svg>
  );
}

export function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2.1c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.16 1.18a10.9 10.9 0 0 1 5.76 0c2.19-1.49 3.15-1.18 3.15-1.18.63 1.58.24 2.75.12 3.04.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.26 5.68.42.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

export function SocialIcon({ provider, className }: { provider: SocialProviderId; className?: string }) {
  return provider === "google" ? <GoogleIcon className={className} /> : <GitHubIcon className={className} />;
}

type Props = {
  providers: SocialProviderId[];
  /** Where to land after signing in. */
  callbackURL: string;
  /** Where to land when the provider created a brand-new account (defaults to callbackURL). */
  newUserCallbackURL?: string;
  /** Page that shows OAuth errors (gets ?error=…&via=<provider> appended). */
  errorPath: "/login" | "/signup";
  disabled?: boolean;
  onError: (message: string) => void;
};

/** "Continue with Google / GitHub" buttons. Renders nothing when no provider is configured. */
export function SocialButtons({ providers, callbackURL, newUserCallbackURL, errorPath, disabled, onError }: Props) {
  const [pending, setPending] = useState<SocialProviderId | null>(null);

  // Coming back with the browser's Back button restores the page as it was
  // (spinner included), so clear the busy state whenever the page is shown.
  useEffect(() => {
    const reset = () => setPending(null);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  if (providers.length === 0) return null;

  async function start(provider: SocialProviderId) {
    setPending(provider);
    const res = await authClient.signIn.social({
      provider,
      callbackURL,
      newUserCallbackURL: newUserCallbackURL ?? callbackURL,
      errorCallbackURL: `${errorPath}?via=${provider}`,
    });
    // On success the browser is already on its way to the provider.
    if (res.error) {
      setPending(null);
      onError(res.error.message || `Could not start the ${SOCIAL_LABEL[provider]} sign-in. Please try again.`);
    }
  }

  return (
    <div className="space-y-4">
      <div className={cn("grid gap-2.5", providers.length > 1 && "sm:grid-cols-2")}>
        {providers.map((provider) => (
          <button
            key={provider}
            type="button"
            data-provider={provider}
            onClick={() => start(provider)}
            disabled={disabled || pending !== null}
            className={buttonClass({ variant: "outline", className: "w-full" })}
          >
            {pending === provider ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : <SocialIcon provider={provider} className="size-[18px]" />}
            {providers.length > 1 ? SOCIAL_LABEL[provider] : `Continue with ${SOCIAL_LABEL[provider]}`}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-3 text-sm text-fg-3" role="separator">
        <span className="h-px flex-1 bg-line" />
        or continue with email
        <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
