/** Placeholder while the account page loads. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl animate-pulse space-y-6" aria-busy="true" aria-label="Loading">
      <div className="h-4 w-40 rounded-full bg-surface-2" />
      <div className="h-9 w-56 rounded-full bg-surface-3" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-44 rounded-2xl bg-surface-2" />
      ))}
    </div>
  );
}
