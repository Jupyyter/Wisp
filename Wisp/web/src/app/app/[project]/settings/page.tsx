import { redirect } from "next/navigation";

/** /app/<project>/settings opens the first category. */
export default async function SettingsIndex({ params }: { params: Promise<{ project: string }> }) {
  const { project } = await params;
  redirect(`/app/${project}/settings/general`);
}
