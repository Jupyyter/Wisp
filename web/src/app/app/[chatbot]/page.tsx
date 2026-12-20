import { redirect } from "next/navigation";
import { chatbotHome } from "@/lib/links";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** A chatbot opens on its inbox. Query parameters, such as ?account=billing, travel along. */
export default async function ChatbotIndex({ params, searchParams }: { params: Promise<{ chatbot: string }>; searchParams: SearchParams }) {
  const [{ chatbot }, sp] = await Promise.all([params, searchParams]);
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) if (typeof value === "string") query.set(key, value);
  redirect(`${chatbotHome(chatbot)}${query.size > 0 ? `?${query}` : ""}`);
}
