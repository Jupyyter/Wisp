import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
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

export const auth = betterAuth({
  baseURL: env.appUrl,
  secret: env.authSecret,
  trustedOrigins: trustedOrigins(),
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
    resetPasswordTokenExpiresIn: RESET_LINK_MINUTES * 60,
    // Signing out everywhere after a reset is what users expect when an
    // account may have been compromised.
    revokeSessionsOnPasswordReset: true,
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
