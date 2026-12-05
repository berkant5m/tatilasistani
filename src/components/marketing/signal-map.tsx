import { PauseOffscreen } from "@/components/motion/pause-offscreen";
import { CITIES, WORLD, WORLD_DOTS_PATH } from "@/data/world-map";
import { LogoMark } from "@/components/brand/logo";
import { MonadMark } from "@/components/brand/monad-logo";

/**
 * Signal Map — a dotted world map with signals arcing between cities.
 * Original implementation: precomputed dots (one SVG path), quadratic arcs with
 * travelling light pulses (CSS dash animation + SMIL heads), pulsing city nodes
 * and floating context chips. Zero JS; static under prefers-reduced-motion.
 */
type CityId = (typeof CITIES)[number]["id"];
const city = (id: CityId) => CITIES.find((c) => c.id === id)!;

const ROUTES: Array<{ from: CityId; to: CityId; delay: number; hot?: boolean }> = [
  { from: "london", to: "antalya", delay: 0, hot: true },
  { from: "antalya", to: "rome", delay: 0.9 },
  { from: "antalya", to: "athens", delay: 1.4 },
  { from: "antalya", to: "dubai", delay: 2.1, hot: true },
  { from: "newyork", to: "london", delay: 2.8 },
  { from: "berlin", to: "antalya", delay: 3.3 },
  { from: "antalya", to: "singapore", delay: 4.0 },
  { from: "barcelona", to: "antalya", delay: 4.6 },
  { from: "tokyo", to: "singapore", delay: 5.2 },
  { from: "saopaulo", to: "newyork", delay: 5.8 },
  { from: "istanbul", to: "berlin", delay: 6.3 },
];

const CYCLE = 7.2;
const HOT: CityId[] = ["london", "dubai", "rome", "singapore"];

function arcPath(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const lift = Math.min(18, dist * 0.32);
  const cx = (a.x + b.x) / 2 - (dy / dist) * lift * 0.15;
  const cy = (a.y + b.y) / 2 - lift;
  return `M${a.x} ${a.y} Q${cx.toFixed(2)} ${cy.toFixed(2)} ${b.x} ${b.y}`;
}

const pct = (id: CityId) => ({ left: `${(city(id).x / WORLD.width) * 100}%`, top: `${(city(id).y / WORLD.height) * 100}%` });

const CHIPS: Array<{ at: CityId; dx: string; dy: string; delay: number; node: React.ReactNode }> = [
  {
    at: "antalya",
    dx: "-50%",
    dy: "calc(-100% - 18px)",
    delay: 0,
    node: (
      <span className="flex items-center gap-2 rounded-full bg-ink py-1.5 pl-1.5 pr-3.5 text-[12px] font-semibold text-paper shadow-[var(--shadow-lift)]">
        <span className="flex size-6 items-center justify-center rounded-full bg-white/10"><LogoMark tone="light" className="size-4" /></span>
        Your agent
      </span>
    ),
  },
  {
    at: "london",
    dx: "-50%",
    dy: "calc(-100% - 14px)",
    delay: 1.2,
    node: <Chip label="traveler.md" value="5 nights · 2 guests" />,
  },
  {
    at: "dubai",
    dx: "-20%",
    dy: "16px",
    delay: 2.6,
    node: (
      <span className="flex items-center gap-2 rounded-full border border-line bg-paper/95 py-1.5 pl-2 pr-3 text-[12px] shadow-[var(--shadow-soft)] backdrop-blur">
        <MonadMark className="h-4" />
        <span className="font-semibold">x402 settled</span>
        <span className="rounded-full bg-lime px-1.5 py-0.5 text-[10px] font-semibold">0.01 USDC</span>
      </span>
    ),
  },
  {
    at: "newyork",
    dx: "-50%",
    dy: "16px",
    delay: 3.8,
    node: <Chip label="ERC-8004" value="agent identity resolved" />,
  },
];

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex items-center gap-2 rounded-full border border-line bg-paper/95 px-3 py-1.5 text-[12px] shadow-[var(--shadow-soft)] backdrop-blur">
      <span className="font-mono text-[11px] font-semibold text-violet-deep">{label}</span>
      <span className="text-muted">{value}</span>
    </span>
  );
}

export function SignalMap() {
  return (
    <PauseOffscreen className="signal-map relative mx-auto w-full max-w-[1240px] select-none" aria-hidden>
      <svg viewBox={`0 0 ${WORLD.width} ${WORLD.height}`} className="h-auto w-full overflow-visible">
        <defs>
          <radialGradient id="sm-fade" cx="50%" cy="45%" r="62%">
            <stop offset="55%" stopColor="#fff" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="sm-mask">
            <rect width={WORLD.width} height={WORLD.height} fill="url(#sm-fade)" />
          </mask>
          <linearGradient id="sm-signal" x1="0" x2="1">
            <stop offset="0%" stopColor="var(--violet)" stopOpacity="0" />
            <stop offset="70%" stopColor="var(--violet-deep)" />
            <stop offset="100%" stopColor="var(--ink)" />
          </linearGradient>
          <radialGradient id="sm-spot">
            <stop offset="0%" stopColor="#fff" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="sm-hot">
            <circle cx={city("antalya").x} cy={city("antalya").y} r="9" fill="url(#sm-spot)" />
            {HOT.map((id, i) => (
              <circle key={id} cx={city(id).x} cy={city(id).y} r="4.5" fill="url(#sm-spot)" className="sm-spot" style={{ animationDelay: `${i * 1.3}s` }} />
            ))}
          </mask>
          <filter id="sm-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="0.6" />
          </filter>
        </defs>

        <g mask="url(#sm-mask)">
          <path d={WORLD_DOTS_PATH} stroke="var(--ink)" strokeOpacity="0.26" strokeWidth="0.46" strokeLinecap="round" fill="none" />
        </g>
        <g mask="url(#sm-hot)">
          <path d={WORLD_DOTS_PATH} stroke="var(--violet-deep)" strokeWidth="0.5" strokeLinecap="round" fill="none" />
        </g>

        {ROUTES.map((r, i) => {
          const d = arcPath(city(r.from), city(r.to));
          const style = { animationDelay: `${r.delay}s`, animationDuration: `${CYCLE}s` } as React.CSSProperties;
          return (
            <g key={i}>
              <path d={d} fill="none" stroke="var(--violet)" strokeOpacity={r.hot ? 0.35 : 0.2} strokeWidth="0.16" />
              <path id={`sm-r${i}`} d={d} pathLength={100} fill="none" stroke="url(#sm-signal)" strokeWidth={r.hot ? 0.42 : 0.3} strokeLinecap="round" className="sm-pulse" style={style} />
              <path d={d} pathLength={100} fill="none" stroke="var(--violet)" strokeWidth="1.1" strokeLinecap="round" filter="url(#sm-glow)" opacity="0.5" className="sm-pulse sm-glow-path" style={style} />
            </g>
          );
        })}

        {CITIES.map((c) => {
          const hub = c.id === "antalya";
          return (
            <g key={c.id} transform={`translate(${c.x} ${c.y})`}>
              <circle r={hub ? 2.8 : 1.7} fill={hub ? "var(--lime)" : "var(--violet)"} opacity="0.4" className="sm-ring" style={{ animationDelay: `${(c.x % 7) / 2}s` }} />
              {hub && <circle r="1.55" fill="#fff" stroke="var(--violet-deep)" strokeWidth="0.16" />}
              <circle r={hub ? 0.9 : 0.62} fill="var(--violet-deep)" />
            </g>
          );
        })}
      </svg>

      {CHIPS.map((chip) => (
        <div key={chip.at} className="absolute hidden sm:block" style={{ ...pct(chip.at), transform: `translate(${chip.dx}, ${chip.dy})` }}>
          <div className="sm-chip" style={{ animationDelay: `${chip.delay}s`, animationDuration: `${CYCLE}s` }}>
            {chip.node}
          </div>
        </div>
      ))}
    </PauseOffscreen>
  );
}
