import Image from "next/image";
import Link from "next/link";

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="TechStairs home">
      <Image
        src="/techstairs-logo.jpg"
        alt=""
        width={160}
        height={48}
        priority
        className={`h-8 w-auto object-contain sm:h-9 ${inverted ? "brightness-0 invert" : ""}`}
      />
      <span className="sr-only">TechStairs</span>
    </Link>
  );
}
