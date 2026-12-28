import Link from "next/link";
import { Link2 } from "lucide-react";

export function BrandLogo({ href = "/", onClick, size = "default" }) {
  const iconBox = size === "sm" ? "size-7 rounded-lg" : "size-8 rounded-lg";
  const iconSize = size === "sm" ? 15 : 17;
  const textSize = size === "sm" ? "text-base" : "text-lg";

  const inner = (
    <span className="group inline-flex shrink-0 items-center gap-2.5">
      <span
        className={`flex ${iconBox} items-center justify-center bg-gradient-to-br from-primary via-indigo-500 to-cyan-500 text-white shadow-sm shadow-primary/30 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3`}
      >
        <Link2 size={iconSize} strokeWidth={2.4} />
      </span>
      <span
        className={`${textSize} font-bold tracking-tight text-foreground`}
      >
        Sqr<span className="text-primary">lnk</span>
      </span>
    </span>
  );

  if (!href) return inner;
  return (
    <Link href={href} onClick={onClick} className="inline-flex shrink-0">
      {inner}
    </Link>
  );
}
