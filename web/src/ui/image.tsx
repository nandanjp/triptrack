import { useState, type ComponentPropsWithoutRef, type CSSProperties } from "react";
import { cn } from "@/lib/utils.ts";

/* An image that arrives gracefully. Until it has loaded the box holds its
   shape and shows a blurred, tiny stand-in (or just the sunken surface);
   then the real picture fades and settles in over it.

   One already in the browser's cache is shown at once: scrolling back to
   images already seen must not replay the fade.

   Give it `aspect` (width over height) whenever it is known, so nothing below
   it moves when it loads. */
export function Image({
  src,
  alt,
  placeholder,
  aspect,
  fit = "cover",
  className,
  imgClassName,
  style,
  onLoad,
  ...props
}: Omit<ComponentPropsWithoutRef<"img">, "placeholder"> & {
  /** A very small version of the same picture, shown blurred while the real one loads. */
  placeholder?: string;
  /** Width over height. */
  aspect?: number;
  fit?: "cover" | "contain";
  /** Extra classes for the <img> itself; `className` goes on the box. */
  imgClassName?: string;
}) {
  const [loaded, setLoaded] = useState(false);

  return (
    <span
      className={cn("relative block overflow-hidden bg-surface-sunken", className)}
      style={{ ...(aspect !== undefined ? { aspectRatio: aspect } : null), ...style } as CSSProperties}
    >
      {placeholder !== undefined && (
        // Scaled up a touch so the blur's soft edge falls outside the box.
        <img
          src={placeholder}
          alt=""
          aria-hidden
          draggable={false}
          className={cn(
            "absolute inset-0 h-full w-full scale-110 blur-lg transition-opacity duration-300",
            fit === "cover" ? "object-cover" : "object-contain",
            loaded && "opacity-0",
          )}
        />
      )}
      <img
        ref={(img) => {
          if (img?.complete && img.naturalWidth > 0) setLoaded(true);
        }}
        src={src}
        alt={alt}
        decoding="async"
        onLoad={(event) => {
          setLoaded(true);
          onLoad?.(event);
        }}
        className={cn(
          "relative h-full w-full transition-[opacity,scale,filter] duration-300 ease-out-notion",
          fit === "cover" ? "object-cover" : "object-contain",
          loaded ? "opacity-100" : "scale-[1.02] opacity-0",
          imgClassName,
        )}
        {...props}
      />
    </span>
  );
}
