/** Placeholder while the new-project page loads. */
export default function Loading() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-4 w-32 rounded-full bg-surface-2" />
      <div className="h-10 w-96 max-w-full rounded-full bg-surface-3" />
      <div className="h-4 w-[28rem] max-w-full rounded-full bg-surface-2" />
      <div className="mt-8 h-11 w-[26rem] max-w-full rounded-xl bg-surface-2" />
    </div>
  );
}
