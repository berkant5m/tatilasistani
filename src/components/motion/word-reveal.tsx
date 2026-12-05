import { cn } from "@/lib/cn";

/**
 * Blur-in word reveal (in the spirit of React Bits' BlurText) implemented with
 * pure CSS: text is server-rendered and readable without JavaScript, animates
 * once on load, and is instant under prefers-reduced-motion.
 */
export function WordReveal({
  lines,
  className,
  delay = 0,
  stagger = 70,
}: {
  lines: string[];
  className?: string;
  delay?: number;
  stagger?: number;
}) {
  let index = 0;
  return (
    <span className={cn("block", className)}>
      {lines.map((line, li) => (
        <span key={li} className="block">
          {line.split(" ").map((word, wi) => {
            const d = delay + index++ * stagger;
            return (
              <span key={wi} className="inline-block whitespace-pre">
                <span className="word-reveal inline-block" style={{ animationDelay: `${d}ms` }}>
                  {word}
                </span>
                {wi < line.split(" ").length - 1 ? " " : ""}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}
