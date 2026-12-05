import Link from "next/link";
import { Loader2 } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

type Variant = "primary" | "inverse" | "secondary" | "ghost" | "accent";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:bg-[#2a2a2a] shadow-[0_1px_0_rgb(255_255_255/0.08)_inset]",
  inverse: "bg-paper text-ink hover:bg-[#ececea]",
  secondary: "border border-line bg-paper text-ink hover:border-ink/40 hover:bg-canvas",
  ghost: "text-ink hover:bg-surface",
  accent: "bg-lime text-ink hover:bg-[#b8ea44]",
};

const sizes: Record<Size, string> = {
  sm: "h-9 min-w-9 px-4 text-[13px]",
  md: "h-11 min-w-11 px-5 text-[14px]",
  lg: "h-13 min-w-13 px-7 text-[15px]",
};

export interface ButtonStyleProps {
  variant?: Variant;
  size?: Size;
  className?: string;
}

export const buttonClass = ({ variant = "primary", size = "md", className }: ButtonStyleProps = {}) =>
  cn(base, variants[variant], sizes[size], className);

export function Button({
  variant,
  size,
  className,
  loading,
  children,
  ...props
}: ButtonStyleProps & React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button className={buttonClass({ variant, size, className })} disabled={loading || props.disabled} aria-busy={loading || undefined} {...props}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant,
  size,
  className,
  children,
  ...props
}: ButtonStyleProps & { href: string; children: React.ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const external = /^https?:\/\//.test(href);
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={buttonClass({ variant, size, className })} {...props}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={buttonClass({ variant, size, className })} {...props}>
      {children}
    </Link>
  );
}
