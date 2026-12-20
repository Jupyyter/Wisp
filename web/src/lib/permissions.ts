/**
 * Who may do what with a chatbot. Shared by the server (every action and
 * route checks it) and the interface (controls a role can't use are hidden),
 * so there are no server-only imports here.
 *
 *   owner  everything, including deleting the chatbot (one per chatbot); it
 *          runs on the owner's plan
 *   admin  runs the chatbot: knowledge base, assistant, widget, API keys, managers
 *   agent  answers customers: inbox and playground; sees the knowledge base
 *
 * Billing is not here: a plan belongs to an account (Your account → Billing).
 */
export type Role = "owner" | "admin" | "agent";

/** Roles an invite link or a role change can hand out (ownership moves by transfer only). */
export const ASSIGNABLE_ROLES: Exclude<Role, "owner">[] = ["admin", "agent"];

export type Permission =
  | "inbox.reply" // answer conversations, take them over, close them
  | "sources.manage" // add, re-index and delete sources
  | "settings.manage" // the assistant (name and picture included), the widget, API keys
  | "managers.manage" // invite links, roles, removing people
  | "chatbot.delete"; // deleting it, or handing it to somebody else

const MATRIX: Record<Permission, Role[]> = {
  "inbox.reply": ["owner", "admin", "agent"],
  "sources.manage": ["owner", "admin"],
  "settings.manage": ["owner", "admin"],
  "managers.manage": ["owner", "admin"],
  "chatbot.delete": ["owner"],
};

export function toRole(value: string | null | undefined): Role {
  return value === "owner" || value === "admin" ? value : "agent";
}

export function can(role: string, permission: Permission) {
  return MATRIX[permission].includes(toRole(role));
}

export const ROLE_INFO: Record<Role, { label: string; description: string }> = {
  owner: { label: "Owner", description: "Everything, including deleting the chatbot. It runs on the owner's plan." },
  admin: { label: "Admin", description: "Runs the chatbot: knowledge base, assistant, widget, API keys and managers." },
  agent: { label: "Agent", description: "Answers customers in the inbox and tries the chatbot in the playground." },
};

/* ------------------------------------------------------------------ */
/* A chatbot's pages                                                   */
/* ------------------------------------------------------------------ */

export type ChatbotPage = "inbox" | "knowledge" | "playground" | "assistant" | "widget" | "api" | "managers";

/**
 * The pages inside a chatbot, /app/<chatbot>/<id>, in the order of the menu:
 * first the daily work, then its settings. `short` is the label where there is
 * little room (the bar at the bottom of a phone).
 */
export const PAGES: { id: ChatbotPage; label: string; short?: string; settings?: boolean; needs?: Permission }[] = [
  { id: "inbox", label: "Inbox" },
  { id: "knowledge", label: "Knowledge base", short: "Knowledge" },
  { id: "playground", label: "Playground" },
  { id: "assistant", label: "Assistant", settings: true, needs: "settings.manage" },
  { id: "widget", label: "Widget", settings: true, needs: "settings.manage" },
  { id: "api", label: "API", settings: true, needs: "settings.manage" },
  { id: "managers", label: "Managers", settings: true },
];

/** The pages a role can open. */
export function pagesFor(role: string) {
  return PAGES.filter((p) => !p.needs || can(role, p.needs));
}
