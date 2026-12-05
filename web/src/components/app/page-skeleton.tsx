/** Loading placeholder shown while a dashboard page streams in. */
export function PageSkeleton({ variant = "cards" }: { variant?: "cards" | "table" | "split" }) {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <div className="h-7 w-52 rounded-lg bg-surface-3" />
        <div className="h-4 w-80 max-w-full rounded-md bg-surface-2" />
      </div>
      {variant === "cards" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-surface-2" />
            ))}
          </div>
          <div className="h-64 rounded-2xl bg-surface-2" />
        </>
      )}
      {variant === "table" && (
        <div className="overflow-hidden rounded-2xl border border-line">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 border-b border-line bg-surface-2/60 last:border-0" />
          ))}
        </div>
      )}
      {variant === "split" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="h-96 rounded-2xl bg-surface-2 lg:col-span-3" />
          <div className="h-64 rounded-2xl bg-surface-2 lg:col-span-2" />
        </div>
      )}
    </div>
  );
}
