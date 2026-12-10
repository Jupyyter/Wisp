/** Placeholder while the plans load (they are read from Stripe). */
export default function Loading() {
  return (
    <div className="animate-pulse space-y-8" aria-busy="true" aria-label="Loading">
      <div className="space-y-2.5">
        <div className="h-9 w-40 rounded-full bg-surface-3" />
        <div className="h-4 w-[28rem] max-w-full rounded-full bg-surface-2" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="h-[27rem] rounded-3xl bg-surface-2" />
        ))}
      </div>
    </div>
  );
}
