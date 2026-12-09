/** Loading placeholder shown while a dashboard page streams in. */
export function PageSkeleton({ variant = "cards" }: { variant?: "cards" | "table" | "split" }) {
  return (
    <div className="animate-pulse space-y-8" aria-busy="true" aria-label="Loading">
      <div className="space-y-2.5">
        <div className="h-9 w-64 max-w-full rounded-full bg-surface-3" />
        <div className="h-4 w-96 max-w-full rounded-full bg-surface-2" />
      </div>
      {variant === "cards" && (
        <>
          <div className="grid gap-x-8 gap-y-6 border-y border-line py-6 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-3">
                <div className="h-4 w-28 rounded-full bg-surface-2" />
                <div className="h-10 w-20 rounded-xl bg-surface-3" />
              </div>
            ))}
          </div>
          <div className="h-64 rounded-2xl bg-surface-2" />
        </>
      )}
      {variant === "table" && (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex h-16 items-center gap-4 border-b border-line px-5 last:border-0">
              <div className="size-9 rounded-full bg-surface-2" />
              <div className="h-4 w-1/3 rounded-full bg-surface-2" />
              <div className="ml-auto h-4 w-20 rounded-full bg-surface-2" />
            </div>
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
