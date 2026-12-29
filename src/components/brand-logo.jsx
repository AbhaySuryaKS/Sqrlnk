import Image from "next/image";
import Link from "next/link";

export function BrandLogo({ href = "/", onClick, size = "default" }) {
  const iconSize = size === "sm" ? "size-7" : "size-8";
  const textSize = size === "sm" ? "text-base" : "text-lg";

  const inner = (
    <span className="group inline-flex shrink-0 items-center gap-2.5">
      <Image
        src="/brand-icon.png"
        alt="Sqrlnk"
        width={32}
        height={32}
        className={`${iconSize} shrink-0 rounded-lg object-contain drop-shadow-xs transition-transform duration-200 group-hover:scale-105`}
      />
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
