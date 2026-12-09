import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { env, socialProviders } from "@/lib/env";
import { sendMail } from "@/lib/mail";
import { bootstrapWorkspaceForUser } from "@/lib/workspace";

/**
 * Origins allowed to call the auth API. A deployed site only trusts APP_URL.
 * While APP_URL points at this machine, any localhost address/port is trusted
 * too, so opening the app as 127.0.0.1 or on another port still signs in.
 */
function trustedOrigins(): string[] {
  const local = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(env.appUrl);
  return local ? [env.appUrl, "http://localhost:*", "http://127.0.0.1:*"] : [env.appUrl];
}

/** Minutes a password-reset link stays valid. */
export const RESET_LINK_MINUTES = 60;

/** Hours an email-confirmation link stays valid. */
export const VERIFY_LINK_HOURS = 24;

/**
 * "Continue with Google / GitHub". A provider is only registered when both of
 * its values are in .env, so a fresh checkout works without any OAuth setup.
 *
 * Redirect URLs to register with the provider:
 *   <APP_URL>/api/auth/callback/google
 *   <APP_URL>/api/auth/callback/github
 */
function configuredSocialProviders() {
  const enabled = socialProviders();
  return {
    ...(enabled.includes("google") && {
      google: {
        clientId: env.googleClientId,
        clientSecret: env.googleClientSecret,
        // Always show Google's account chooser instead of silently reusing
        // whichever Google account the browser happens to be signed in to.
        prompt: "select_account" as const,
      },
    }),
    ...(enabled.includes("github") && {
      github: {
        clientId: env.githubClientId,
        clientSecret: env.githubClientSecret,
        // Use the GitHub username (login) as the display name rather than the
        // optional "real name" field of the profile.
        mapProfileToUser: (profile: { login: string }) => ({ name: profile.login }),
      },
    }),
  };
}

export const auth = betterAuth({
  baseURL: env.appUrl,
  secret: env.authSecret,
  trustedOrigins: trustedOrigins(),
  // OAuth problems that happen before Better Auth knows which page started the
  // sign-in (an expired or foreign `state`) land on our login page, which
  // explains them, instead of on a bare error page.
  onAPIError: { errorURL: `${env.appUrl}/login` },
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // An account only works once its owner has opened the link sent to the
    // address, so nobody can sign up with an email that isn't theirs.
    // (Google and GitHub accounts arrive already verified by the provider.)
    requireEmailVerification: true,
    // Someone signed up with an address that already has an account. The form
    // answers exactly as for a new address (so it can't be used to find out
    // who has an account); the owner gets told instead.
    onExistingUserSignUp: async ({ user }) => {
      await sendMail({
        to: user.email,
        subject: "You already have a Wisp account",
        body: [
          `Hi ${user.name || "there"},`,
          "Someone, probably you, just tried to create a Wisp account with this email address. There already is one, so nothing was changed.",
          "If you forgot your password, you can choose a new one.",
        ],
        cta: { label: "Reset your password", url: `${env.appUrl}/forgot-password` },
        footer: "If this wasn't you, you can ignore this email. Your account is unchanged.",
      });
    },
    resetPasswordTokenExpiresIn: RESET_LINK_MINUTES * 60,
    // Signing out everywhere after a reset is what users expect when an
    // account may have been compromised.
    revokeSessionsOnPasswordReset: true,
    // Completing a reset proves the person controls the mailbox.
    onPasswordReset: async ({ user }) => {
      await db.update(schema.user).set({ emailVerified: true }).where(eq(schema.user.id, user.id));
    },
    sendResetPassword: async ({ user, token }) => {
      await sendMail({
        to: user.email,
        subject: "Reset your Wisp password",
        body: [
          `Hi ${user.name || "there"},`,
          "We received a request to reset the password for your Wisp account. Use the button below to choose a new one.",
        ],
        cta: { label: "Choose a new password", url: `${env.appUrl}/reset-password?token=${encodeURIComponent(token)}` },
        footer: `This link expires in ${RESET_LINK_MINUTES} minutes and can be used once. If you didn't ask for it, you can ignore this email — your password stays the same.`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    // Trying to sign in before confirming sends a fresh link.
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: VERIFY_LINK_HOURS * 60 * 60,
    sendVerificationEmail: async ({ user, url }) => {
      await sendMail({
        to: user.email,
        subject: "Confirm your email for Wisp",
        body: [
          `Hi ${user.name || "there"},`,
          "Confirm that this is your email address to finish creating your Wisp account. You'll be signed in straight away.",
        ],
        cta: { label: "Confirm my email", url },
        footer: `This link expires in ${VERIFY_LINK_HOURS} hours. If you didn't create a Wisp account, you can ignore this email and no account will be activated.`,
      });
    },
  },
  socialProviders: configuredSocialProviders(),
  account: {
    accountLinking: {
      enabled: true,
      // A signed-in user may connect a Google/GitHub account that uses another
      // email address (Settings → Sign-in methods). Automatic linking by email
      // on sign-in keeps Better Auth's default: it only happens when the
      // existing account's email is verified, so nobody can pre-register
      // someone else's address and wait for them to "Continue with Google".
      allowDifferentEmails: true,
    },
  },
  // Rate limiting is on in production builds. Better Auth's default for the
  // sign-in routes is 3 requests per 10 seconds, which a person signing out
  // and back in a few times in a row runs into. Counting per minute keeps the
  // same ceiling for password guessing (about 20 tries a minute per address)
  // without locking out ordinary use.
  rateLimit: {
    customRules: {
      "/sign-in/email": { window: 60, max: 20 },
      "/sign-up/email": { window: 60, max: 10 },
      // Starting a Google/GitHub sign-in involves no secret that could be guessed.
      "/sign-in/social": { window: 60, max: 30 },
      // "Send it again" on the check-your-inbox screen: enough for a person, too few to flood a mailbox.
      "/send-verification-email": { window: 60, max: 5 },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh once a day
  },
  databaseHooks: {
    user: {
      create: {
        after: async (createdUser) => {
          // Every new account gets a workspace and a bot so the product is
          // usable immediately after sign-up.
          await bootstrapWorkspaceForUser(createdUser.id, createdUser.name);
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
