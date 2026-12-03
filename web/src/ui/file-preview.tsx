import { ImageOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils.ts";

/* A small picture of an image file that has not been uploaded: for showing
   someone what they picked before anything is sent.

   A camera's files are tens of megapixels; decoding a folder of them at full
   size would stall the tab. So each is decoded straight to a few hundred
   pixels, two at a time, and only once it is scrolled into view. A file is
   decoded once however many times its preview is shown. */

const decoded = new WeakMap<File, Promise<ImageBitmap>>();
let running = 0;
const waiting: (() => void)[] = [];

function small(file: File): Promise<ImageBitmap> {
    let promise = decoded.get(file);
    if (promise === undefined) {
        promise = (async () => {
            if (running >= 2) await new Promise<void>((resolve) => waiting.push(resolve));
            running += 1;
            try {
                return await createImageBitmap(file, { resizeWidth: 360, resizeQuality: "low" });
            } finally {
                running -= 1;
                waiting.shift()?.();
            }
        })();
        decoded.set(file, promise);
    }
    return promise;
}

export function FilePreview({ file, className }: { file: File | undefined; className?: string }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [state, setState] = useState<"waiting" | "shown" | "unreadable">("waiting");

    useEffect(() => {
        const el = canvas.current;
        if (el === null || file === undefined) return;
        let cancelled = false;
        const observer = new IntersectionObserver(
            (entries) => {
                if (!entries.some((entry) => entry.isIntersecting)) return;
                observer.disconnect();
                small(file).then(
                    (bitmap) => {
                        if (cancelled) return;
                        el.width = bitmap.width;
                        el.height = bitmap.height;
                        el.getContext("2d")?.drawImage(bitmap, 0, 0);
                        setState("shown");
                    },
                    // Not an image the browser can read: another type renamed, a damaged file.
                    () => !cancelled && setState("unreadable"),
                );
            },
            { rootMargin: "200px" },
        );
        observer.observe(el);
        return () => {
            cancelled = true;
            observer.disconnect();
        };
    }, [file]);

    return (
        <span className={cn("relative block overflow-hidden bg-surface-sunken", className)}>
            <canvas ref={canvas} className={cn("h-full w-full object-cover transition-opacity duration-200", state === "shown" ? "opacity-100" : "opacity-0")} />
            {(state === "unreadable" || file === undefined) && (
                <span className="absolute inset-0 flex items-center justify-center text-ink-disabled">
                    <ImageOff className="size-5" />
                </span>
            )}
        </span>
    );
}
