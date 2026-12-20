import { cn } from "@/lib/utils";

/** One choice out of a few short ones. The chosen one is solid, like everything that is selected. */
export function Segmented<T>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div>
      <div className="mb-2 text-[15px] font-[600] text-fg">{label}</div>
      <div role="radiogroup" aria-label={label} className="flex w-fit max-w-full flex-wrap gap-1 rounded-2xl bg-surface-2 p-1">
        {options.map((o) => (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-10 rounded-xl px-4 text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
              o.value === value ? "bg-brand font-[620] text-brand-fg shadow-soft" : "font-[480] text-fg-2 hover:bg-surface-3 hover:text-fg",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
