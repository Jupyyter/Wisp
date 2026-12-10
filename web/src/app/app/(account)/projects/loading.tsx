/** Placeholder while the project cards load. */
export default function Loading() {
  return (
    <div className="animate-pulse space-y-8" aria-busy="true" aria-label="Loading">
      <div className="space-y-2.5">
        <div className="h-9 w-56 rounded-full bg-surface-3" />
        <div className="h-4 w-96 max-w-full rounded-full bg-surface-2" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[13.5rem] rounded-3xl bg-surface-2" />
        ))}
      </div>
    </div>
  );
}
