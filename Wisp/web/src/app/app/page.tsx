import { redirect } from "next/navigation";
import { defaultProject } from "@/lib/projects";
import { requireUser } from "@/lib/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Sections of a project that a link may name without knowing which project (`/app?to=settings/api`). */
const SECTION = /^(knowledge|inbox|playground|settings)(\/[a-z0-9-]+)?$/;

/**
 * /app opens the project you were last in (or your first one). Someone
 * without a project yet names their first one. `?to=` picks a page inside
 * the project, so pages like the API docs can link to "your API keys".
 */
export default async function AppHome({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const project = await defaultProject(user.id);

  const rest = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (key !== "to" && typeof value === "string") rest.set(key, value);
  }
  const query = rest.size > 0 ? `?${rest}` : "";

  if (!project) redirect(`/app/new${query}`);
  const to = typeof sp.to === "string" && SECTION.test(sp.to) ? `/${sp.to}` : "";
  redirect(`/app/${project.slug}${to}${query}`);
}
