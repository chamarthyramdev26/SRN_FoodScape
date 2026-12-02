export function LoadingState({ label = 'Preparing fresh flavours...', count = 3 }) {
  return (
    <div className="space-y-4" role="status" aria-live="polite" aria-label={label}>
      <div className="flex items-center gap-2.5 text-sm font-medium text-[#5C554E]">
        <span className="h-2.5 w-2.5 rounded-full bg-[#D71920] animate-ping" />
        <span>{label}</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl bg-white p-4 border border-[#171717]/8 animate-pulse space-y-3"
          >
            <div className="h-40 rounded-xl bg-[#EDE1CF]" />
            <div className="h-4 w-2/3 rounded bg-[#EDE1CF]" />
            <div className="h-3 w-full rounded bg-[#F7F0E5]" />
            <div className="h-9 w-1/2 rounded-full bg-[#EDE1CF]" />
          </div>
        ))}
      </div>
    </div>
  );
}
