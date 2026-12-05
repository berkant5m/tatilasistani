import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";

/** Founder-supplied logo (tightly cropped variant of public/brand/main_logo_*.svg, artwork unchanged). */
export function Logo({ tone = "dark", className, href = "/" }: { tone?: "dark" | "light"; className?: string; href?: string | null }) {
  const img = (
    <Image
      src={tone === "dark" ? "/brand/logo_black.svg" : "/brand/logo_white.svg"}
      alt="tatilasistanı"
      width={641}
      height={100}
      priority
      unoptimized
      className={cn("h-6 w-auto", className)}
    />
  );
  if (!href) return img;
  return (
    <Link href={href} className="inline-flex items-center rounded-md" aria-label="tatilasistanı home">
      {img}
    </Link>
  );
}

export function LogoMark({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) {
  return (
    <Image
      src={tone === "dark" ? "/brand/icon_black.svg" : "/brand/icon_white.svg"}
      alt=""
      width={64}
      height={64}
      unoptimized
      className={cn("size-7", className)}
    />
  );
}
