import { PageSkeleton } from "@/components/app/page-skeleton";

// Each dashboard route has its own boundary so navigating between sibling
// pages shows this placeholder instantly instead of blocking on data.
export default function Loading() {
  return <PageSkeleton variant="split" />;
}
