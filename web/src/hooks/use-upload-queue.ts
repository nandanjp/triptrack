import { useCallback, useEffect, useRef, useState } from "react";

export type UploadState = "waiting" | "uploading" | "done" | "failed" | "rejected";

export type UploadItem = {
    key: number;
    file: File;
    state: UploadState;
    /** 0 to 1, while uploading. */
    progress: number;
    /** Why it failed or was turned away, or anything the upload wants said. */
    message?: string;
};

/* A queue of files being sent, a few at a time.

   You supply `upload`: send one file, call `report` with 0 to 1 as it goes,
   resolve when it is done (optionally with a message to show), throw an Error
   when it fails. The queue does the rest: holds the order, runs `parallel` at
   once, keeps each file's progress, and lets a failed one be tried again.

   `validate` turns a file away before anything is sent, by returning why.

   The queue lives in the component that calls this. For uploads that must
   survive navigation, keep the same logic in a store outside React instead. */
export function useUploadQueue({
    upload,
    validate,
    parallel = 3,
}: {
    upload: (file: File, report: (progress: number) => void) => Promise<string | void>;
    validate?: (file: File) => string | undefined;
    parallel?: number;
}) {
    const items = useRef<UploadItem[]>([]);
    const nextKey = useRef(1);
    const running = useRef(0);
    const [, render] = useState(0);
    // The latest functions, so a queue started with one render's props finishes with the current ones.
    const latest = useRef({ upload, validate });
    latest.current = { upload, validate };

    // Progress arrives many times a second per file; one render per frame is plenty.
    const frame = useRef(0);
    const changed = useCallback(() => {
        if (frame.current !== 0) return;
        frame.current = requestAnimationFrame(() => {
            frame.current = 0;
            render((n) => n + 1);
        });
    }, []);
    useEffect(() => () => cancelAnimationFrame(frame.current), []);

    const pump = useCallback(() => {
        while (running.current < parallel) {
            const item = items.current.find((i) => i.state === "waiting");
            if (item === undefined) return;
            running.current += 1;
            Object.assign(item, { state: "uploading", progress: 0, message: undefined });
            changed();
            latest.current
                .upload(item.file, (progress) => {
                    item.progress = progress;
                    changed();
                })
                .then(
                    (message) => Object.assign(item, { state: "done", progress: 1, message: message ?? undefined }),
                    (error: unknown) => Object.assign(item, { state: "failed", message: error instanceof Error ? error.message : "It could not be sent" }),
                )
                .finally(() => {
                    running.current -= 1;
                    changed();
                    pump();
                });
        }
    }, [parallel, changed]);

    const add = useCallback(
        (files: File[]) => {
            for (const file of files) {
                const refused = latest.current.validate?.(file);
                items.current.push({ key: nextKey.current++, file, state: refused === undefined ? "waiting" : "rejected", progress: 0, message: refused });
            }
            changed();
            pump();
        },
        [changed, pump],
    );

    const retry = useCallback(
        (key: number) => {
            const item = items.current.find((i) => i.key === key);
            if (item?.state !== "failed") return;
            item.state = "waiting";
            changed();
            pump();
        },
        [changed, pump],
    );

    /** Drops everything that has reached an end; work in flight stays. */
    const clear = useCallback(() => {
        items.current = items.current.filter((i) => i.state === "waiting" || i.state === "uploading");
        changed();
    }, [changed]);

    const list = [...items.current];
    return { items: list, busy: list.some((i) => i.state === "waiting" || i.state === "uploading"), add, retry, clear };
}
