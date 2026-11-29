import Image from "next/image";
import { DeviceArt } from "./device-art";

interface ProductMediaProps {
  src?: string | null;
  alt: string;
  category: string;
  color?: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}

export function ProductMedia({ src, alt, category, color, className, priority, sizes }: ProductMediaProps) {
  if (src) {
    return (
      <div className={`relative ${className ?? ""}`}>
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          priority={priority}
          sizes={sizes ?? "(min-width: 1024px) 33vw, 100vw"}
          className="object-contain"
        />
      </div>
    );
  }
  return <DeviceArt category={category} color={color} label={alt} className={className} />;
}
