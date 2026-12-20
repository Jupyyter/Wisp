/** Cookie with the address of the chatbot opened last, for links that can't say which one they mean (/app?to=api). Set by the menu. */
export const LAST_CHATBOT_COOKIE = "wisp.chatbot";

/** Where a chatbot opens: its inbox, the first page in its menu. */
export function chatbotHome(slug: string) {
  return `/app/${slug}/inbox`;
}
