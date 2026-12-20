import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "@/lib/env";

/**
 * Outgoing email over SMTP (works with Gmail app passwords, Resend, Mailgun,
 * Brevo, …). When SMTP_HOST is not set, messages are printed to the server
 * log instead, so flows like "forgot password" stay testable in development.
 */

let transporter: Transporter | null = null;

export function isMailConfigured() {
  return Boolean(env.smtpHost);
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465, // 465 = implicit TLS, 587/25 = STARTTLS
      auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
    });
  }
  return transporter;
}

export type Mail = {
  to: string | string[];
  subject: string;
  /** Short paragraphs of plain text. */
  body: string[];
  cta?: { label: string; url: string };
  footer?: string;
};

export async function sendMail(mail: Mail, opts: { skipIfUnconfigured?: boolean } = {}) {
  const text = renderText(mail);
  if (!isMailConfigured()) {
    if (!opts.skipIfUnconfigured) {
      console.log(
        `\n[wisp] Email not sent (SMTP is not configured) — printing it instead:\n  To: ${[mail.to].flat().join(", ")}\n  Subject: ${mail.subject}\n${text
          .split("\n")
          .map((l) => "  " + l)
          .join("\n")}\n`,
      );
    }
    return { delivered: false as const };
  }
  await getTransporter().sendMail({
    from: env.emailFrom,
    to: mail.to,
    subject: mail.subject,
    text,
    html: renderHtml(mail),
  });
  return { delivered: true as const };
}

function renderText(mail: Mail) {
  return [...mail.body, mail.cta ? `${mail.cta.label}: ${mail.cta.url}` : "", mail.footer ?? ""].filter(Boolean).join("\n\n");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Simple, client-safe HTML email (tables + inline styles). Same palette as the
 * app in light: white paper on the grey frame, blue button, ink text.
 * Exported so it can be previewed.
 */
export function renderHtml(mail: Mail) {
  const paragraphs = mail.body
    .map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#444c5d;">${esc(p)}</p>`)
    .join("");
  const cta = mail.cta
    ? `<p style="margin:24px 0 8px;"><a href="${esc(mail.cta.url)}" style="display:inline-block;background:#4364c4;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:14px;">${esc(mail.cta.label)}</a></p>
       <p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#585f6f;">Or copy this link:<br><span style="word-break:break-all;color:#324fae;">${esc(mail.cta.url)}</span></p>`
    : "";
  const footer = mail.footer
    ? `<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #d6dce8;font-size:12px;line-height:1.5;color:#585f6f;">${esc(mail.footer)}</p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#d3dffa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#d3dffa;padding:32px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;"><tr><td style="padding:0 6px 18px;">
<span style="display:inline-block;width:9px;height:9px;border:2px solid #4364c4;border-radius:999px;margin-right:9px;"></span><span style="font-size:19px;font-weight:650;letter-spacing:-0.02em;color:#262d3f;">wisp</span>
</td></tr><tr><td style="background:#ffffff;border-radius:24px;padding:32px 30px 28px;">
<h1 style="margin:0 0 16px;font-size:22px;font-weight:650;line-height:1.3;letter-spacing:-0.01em;color:#262d3f;">${esc(mail.subject)}</h1>
${paragraphs}${cta}${footer}
</td></tr></table></td></tr></table></body></html>`;
}
