"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { DeviceArt } from "./device-art";

interface ProductGalleryProps {
  images: string[];
  alt: string;
  category: string;
  color?: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
  activeIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  enableKeyboard?: boolean;
}

export function ProductGallery({
  images,
  alt,
  category,
  color,
  className,
  priority,
  sizes,
  activeIndex,
  onActiveIndexChange,
  enableKeyboard = false,
}: ProductGalleryProps) {
  const multiple = images.length > 1;
  const controlled = activeIndex !== undefined;
  const [internalIndex, setInternalIndex] = useState(0);
  const index = Math.min(Math.max(0, controlled ? activeIndex : internalIndex), Math.max(0, images.length - 1));
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  const commit = (next: number) => {
    if (images.length === 0) return;
    const wrapped = (next + images.length) % images.length;
    if (!controlled) setInternalIndex(wrapped);
    onActiveIndexChange?.(wrapped);
  };

  const onArrowClick = (direction: number) => (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    commit(index + direction);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!multiple || event.pointerType === "mouse") return;
    gesture.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!gesture.current) return;
    const dx = event.clientX - gesture.current.x;
    const dy = event.clientY - gesture.current.y;
    gesture.current = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
    swiped.current = true;
    commit(index + (dx < 0 ? 1 : -1));
  };

  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (!swiped.current) return;
    event.preventDefault();
    event.stopPropagation();
    swiped.current = false;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!enableKeyboard || !multiple) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    commit(index + (event.key === "ArrowRight" ? 1 : -1));
  };

  if (images.length === 0) {
    return <DeviceArt category={category} color={color} label={alt} className={className} />;
  }

  return (
    <div
      className={`h-full w-full overflow-hidden touch-pan-y ${className ?? ""}`}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        gesture.current = null;
      }}
      onClickCapture={onClickCapture}
      onKeyDown={onKeyDown}
      tabIndex={enableKeyboard && multiple ? 0 : undefined}
      role="group"
      aria-roledescription="carousel"
      aria-label={`${alt} photos`}
    >
      <div className="h-full">
        <div
          className="flex h-full w-full transition-transform duration-300 ease-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {images.map((src, imageIndex) => (
            <div key={src} className="relative h-full min-w-0 shrink-0 grow-0 basis-full p-4">
              <Image
                src={src}
                alt={imageIndex === index ? `${alt}, photo ${imageIndex + 1} of ${images.length}` : ""}
                fill
                unoptimized
                priority={priority && imageIndex === 0}
                sizes={sizes ?? "(min-width: 1024px) 33vw, 100vw"}
                className="object-contain"
              />
            </div>
          ))}
        </div>
      </div>
      {multiple && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex items-center justify-center gap-1.5 rounded-full" aria-hidden>
          <span className="flex items-center gap-1.5 rounded-full bg-white/90 px-2 py-1 shadow-sm ring-1 ring-slate-200">
          {images.map((src, imageIndex) => (
            <span
              key={src}
              className={`h-1.5 rounded-full bg-brand-600 transition-all ${imageIndex === index ? "w-4 opacity-100" : "w-1.5 opacity-35"}`}
            />
          ))}
          </span>
        </div>
      )}
      {multiple && (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            className="absolute left-2 top-1/2 z-20 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-slate-800 shadow-sm ring-1 ring-slate-200 hover:bg-white"
            onClick={onArrowClick(-1)}
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            className="absolute right-2 top-1/2 z-20 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-slate-800 shadow-sm ring-1 ring-slate-200 hover:bg-white"
            onClick={onArrowClick(1)}
          >
            <ChevronRight className="size-4" />
          </button>
        </>
      )}
      <span className="sr-only" aria-live="polite">
        Photo {index + 1} of {images.length}
      </span>
    </div>
  );
}
