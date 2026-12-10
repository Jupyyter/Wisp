import { redirect } from "next/navigation";
import { projectHome } from "@/lib/links";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** A project opens on its knowledge base (the first page in the menu). Query parameters, such as ?account=billing, travel along. */
export default async function ProjectHome({ params, searchParams }: { params: Promise<{ project: string }>; searchParams: SearchParams }) {
  const [{ project }, sp] = await Promise.all([params, searchParams]);
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) if (typeof value === "string") query.set(key, value);
  redirect(`${projectHome(project)}${query.size > 0 ? `?${query}` : ""}`);
}
