import type { Complexity } from "@/lib/types";

const STYLES: Record<Complexity, string> = {
  Beginner: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/30",
  Intermediate: "bg-amber-500/10 text-amber-300 ring-amber-500/30",
  Advanced: "bg-rose-500/10 text-rose-300 ring-rose-500/30",
};

export function ComplexityBadge({ level }: { level: Complexity }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[level]}`}>{level}</span>
  );
}
