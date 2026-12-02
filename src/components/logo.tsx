import Image from "next/image";
import Link from "next/link";

export function Logo({ variant = "header" }: { variant?: "header" | "footer" }) {
  const onDark = variant === "footer";

  return (
    <Link href="/" className="inline-flex items-center" aria-label="TechStairs home">
      <span className={onDark ? "inline-flex rounded-xl bg-white px-2.5 py-1.5" : "inline-flex"}>
        <Image
          src="/techstairs-logo-mark.jpg"
          alt=""
          width={972}
          height={694}
          priority={variant === "header"}
          className={onDark ? "h-16 w-auto object-contain sm:h-20" : "h-10 w-auto object-contain sm:h-11"}
        />
      </span>
      <span className="sr-only">TechStairs</span>
    </Link>
  );
}
