import { cn } from "@/lib/cn";

type Tone = "neutral" | "live" | "sample" | "violet" | "success" | "warning" | "danger" | "dark";

const tones: Record<Tone, string> = {
  neutral: "border-line bg-paper text-muted",
  live: "border-ink/10 bg-lime text-ink",
  sample: "border-line bg-surface text-muted",
  violet: "border-violet/30 bg-violet/12 text-violet-deep",
  success: "border-success/20 bg-success/8 text-success",
  warning: "border-warning/20 bg-warning/8 text-warning",
  danger: "border-danger/20 bg-danger/8 text-danger",
  dark: "border-white/10 bg-white/8 text-white/80",
};

export function Badge({
  tone = "neutral",
  dot,
  className,
  children,
}: {
  tone?: Tone;
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-semibold leading-none whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full bg-current", tone === "live" && "animate-pulse-dot bg-ink")} aria-hidden />}
      {children}
    </span>
  );
}
