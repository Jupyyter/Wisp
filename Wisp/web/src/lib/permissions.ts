/**
 * Who may do what inside a project. Shared by the server (every action and
 * route checks it) and the interface (controls a role can't use are hidden),
 * so there are no server-only imports here.
 *
 *   owner  everything, including deleting the project (one per project); the
 *          project runs on the owner's plan
 *   admin  runs the project: knowledge base, assistant, widget, API keys, members
 *   agent  answers customers: inbox and playground; sees the knowledge base
 *
 * Billing is not here: a plan belongs to an account (Your account → Billing).
 */
export type Role = "owner" | "admin" | "agent";

export const ROLES: Role[] = ["owner", "admin", "agent"];

/** Roles an invite link or a role change can hand out (ownership moves by transfer only). */
export const ASSIGNABLE_ROLES: Exclude<Role, "owner">[] = ["admin", "agent"];

export type Permission =
  | "inbox.reply" // answer conversations, take them over, close them
  | "sources.manage" // add, re-index and delete sources
  | "settings.manage" // assistant, widget, API keys, server details
  | "members.manage" // invite links, roles, removing people
  | "project.rename"
  | "project.delete";

const MATRIX: Record<Permission, Role[]> = {
  "inbox.reply": ["owner", "admin", "agent"],
  "sources.manage": ["owner", "admin"],
  "settings.manage": ["owner", "admin"],
  "members.manage": ["owner", "admin"],
  "project.rename": ["owner", "admin"],
  "project.delete": ["owner"],
};

export function toRole(value: string | null | undefined): Role {
  return value === "owner" || value === "admin" ? value : "agent";
}

export function can(role: string, permission: Permission) {
  return MATRIX[permission].includes(toRole(role));
}

export const ROLE_INFO: Record<Role, { label: string; description: string }> = {
  owner: { label: "Owner", description: "Everything, including deleting the project. The project runs on the owner's plan." },
  admin: { label: "Admin", description: "Runs the project: knowledge base, assistant, widget, API keys and members." },
  agent: { label: "Agent", description: "Answers customers in the inbox and tries the assistant in the playground." },
};

/* ------------------------------------------------------------------ */
/* Settings categories                                                 */
/* ------------------------------------------------------------------ */

export type SettingsCategory = "general" | "assistant" | "widget" | "api" | "members" | "server";

export const SETTINGS: { id: SettingsCategory; label: string; description: string; needs?: Permission }[] = [
  { id: "general", label: "General", description: "Name, details and the project's danger zone." },
  { id: "assistant", label: "Assistant", description: "Name, greeting and the instructions the model follows.", needs: "settings.manage" },
  { id: "widget", label: "Widget", description: "How the chat looks on your website, and the snippet that puts it there.", needs: "settings.manage" },
  { id: "api", label: "API", description: "Keys for server-to-server access to the chat API.", needs: "settings.manage" },
  { id: "members", label: "Members", description: "Who works on this project, and invite links for new people." },
  { id: "server", label: "Server", description: "What this Wisp server runs on, read from its .env file.", needs: "settings.manage" },
];

/** The settings pages a role can open, in navigation order. */
export function settingsFor(role: string) {
  return SETTINGS.filter((s) => !s.needs || can(role, s.needs));
}
