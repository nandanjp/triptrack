import { Check, CircleAlert, FolderOpen, ImagePlus, Info, RotateCw, Upload, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/ui/button.tsx";
import { FilePreview } from "@/ui/file-preview.tsx";
import { StepDialog } from "@/ui/step-dialog.tsx";
import { useUploadQueue, type UploadItem } from "@/hooks/use-upload-queue.ts";
import { carriesFiles, filesFromDrop, pickFiles } from "@/lib/files.ts";
import { cn } from "@/lib/utils.ts";

const megabytes = (bytes: number): string => {
    const mb = bytes / (1024 * 1024);
    return mb >= 1000 ? `${(mb / 1024).toFixed(1)} GB` : mb >= 10 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
};

/* Somewhere to drop files, with the two buttons for people who would sooner
   choose them. Lights up while files are dragged over it. Use it on a page,
   or as the first step of `FileUploader`. */
export function FileDropArea({
    onFiles,
    title = "Drop files here",
    hint,
    accept,
    folders = true,
    more,
    className,
}: {
    onFiles: (files: File[]) => void;
    title?: ReactNode;
    /** What is accepted, in words: "JPEGs up to 32 MB each". */
    hint?: ReactNode;
    /** For the system chooser only; it does not filter drops. Check those with a `validate`. */
    accept?: string;
    /** Offer "Choose a folder". */
    folders?: boolean;
    /** Another way to get files, beside the choose buttons: "From this trip", say. */
    more?: ReactNode;
    className?: string;
}) {
    const [over, setOver] = useState(false);
    return (
        <div
            onDragOver={(event) => {
                if (!carriesFiles(event)) return;
                // Without this the browser opens the dropped file.
                event.preventDefault();
                setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(event) => {
                if (!carriesFiles(event)) return;
                event.preventDefault();
                // The window may have its own drop target; this one has the files.
                event.stopPropagation();
                setOver(false);
                void filesFromDrop(event.dataTransfer).then(onFiles);
            }}
            className={cn(
                "flex min-h-64 flex-col items-center justify-center rounded-overlay border-2 border-dashed px-6 py-10 text-center transition-colors duration-150",
                over ? "border-accent bg-accent-tint" : "border-hairline-strong",
                className,
            )}
        >
            <Upload className={cn("size-8 transition-colors duration-150", over ? "text-accent-text" : "text-ink-tertiary")} />
            <p className="mt-4 text-h3 text-ink">{title}</p>
            {hint !== undefined && <p className="mt-1 text-sm text-ink-secondary">{hint}</p>}
            <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Button variant="primary" onClick={() => pickFiles(onFiles, { accept })}>
                    <ImagePlus />
                    Choose files
                </Button>
                {folders && (
                    <Button onClick={() => pickFiles(onFiles, { folder: true })}>
                        <FolderOpen />
                        Choose a folder
                    </Button>
                )}
                {more}
            </div>
        </div>
    );
}

const TILES = "grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2";
const sameFile = (a: File, b: File): boolean => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

function Tile({ item, onRetry }: { item: UploadItem; onRetry: () => void }) {
    const problem = item.state === "failed" || item.state === "rejected";
    return (
        <li className="relative">
            <span className="relative block overflow-hidden rounded-surface">
                <FilePreview file={item.file} className={cn("aspect-square transition-opacity duration-200", item.state !== "done" && "opacity-55")} />
                {/* How far along, as a bar across the bottom of its own picture. */}
                {item.state === "uploading" && (
                    <span className="absolute inset-x-0 bottom-0 h-1 bg-black/25">
                        <span className="block h-full bg-accent transition-[width] duration-150 ease-out-notion" style={{ width: `${item.progress * 100}%` }} />
                    </span>
                )}
                {(item.state === "uploading" || item.state === "waiting") && (
                    <span className="absolute inset-x-0 bottom-1.5 text-center text-caption font-medium text-white tabular-nums [text-shadow:0_1px_2px_rgb(0_0_0/0.6)]">
                        {item.state === "uploading" ? `${Math.round(item.progress * 100)}%` : "Waiting"}
                    </span>
                )}
                {item.state === "done" && (
                    <span className="absolute top-1.5 right-1.5 flex size-6 animate-scale-in items-center justify-center rounded-full bg-tag-green-ink text-white shadow-sm">
                        <Check className="size-3.5" />
                    </span>
                )}
                {problem && (
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-surface/80 px-2 text-center text-caption text-danger">
                        <CircleAlert className="size-4" />
                        {item.message}
                        {item.state === "failed" && (
                            <Button size="sm" onClick={onRetry}>
                                <RotateCw />
                                Retry
                            </Button>
                        )}
                    </span>
                )}
            </span>
            <p className="mt-1 truncate text-caption text-ink-tertiary">{item.state === "done" && item.message !== undefined ? item.message : item.file.name}</p>
        </li>
    );
}

/* Uploading as four steps in one dialog: choose the files, look them over,
   watch them go, see what happened.

   You supply `upload`, which sends one file and reports its progress; see
   `useUploadQueue` for its contract and `sendWithProgress` in lib/files for a
   request that can report. Everything else is here: the drop area, previews,
   leaving files out, files turned away by `validate` with the reason shown,
   a few uploads at a time, retry, and the summary. A message an upload
   resolves with ("already here") is shown on its tile and again in the summary.

   Nothing is sent until the review step's button is pressed. To open it on
   files dropped elsewhere on the page, pass them as `dropped`. */
export function FileUploader({
    open,
    onOpenChange,
    upload,
    validate,
    dropped,
    accept,
    hint,
    noun = "file",
    parallel,
    onFinished,
    doneAction,
    more,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    upload: (file: File, report: (progress: number) => void) => Promise<string | void>;
    validate?: (file: File) => string | undefined;
    /** Files to start the review step with. A new array is a new batch. */
    dropped?: File[];
    accept?: string;
    hint?: ReactNode;
    /** Singular; an "s" is added for any count but one. */
    noun?: string;
    parallel?: number;
    /** Called once each batch has settled, with what happened to every file. */
    onFinished?: (items: UploadItem[]) => void;
    /** A button for the last step beside "Upload more": "See them", say. */
    doneAction?: ReactNode;
    /** Another way in, offered beside the choose buttons on the first step. */
    more?: ReactNode;
}) {
    const queue = useUploadQueue({ upload, validate, parallel });
    const [staged, setStaged] = useState<File[]>([]);
    const stage = (files: File[]) =>
        setStaged((prev) => [...prev, ...files.filter((file, i) => !prev.some((p) => sameFile(p, file)) && files.findIndex((f) => sameFile(f, file)) === i)]);
    useEffect(() => {
        if (dropped !== undefined && dropped.length > 0) stage(dropped);
    }, [dropped]);

    // Where the dialog is follows from what there is: files chosen and not
    // sent are reviewed, files in flight are watched, files landed are summed
    // up. Closing and reopening therefore lands on the right step.
    const step = staged.length > 0 ? 1 : queue.busy ? 2 : queue.items.length > 0 ? 3 : 0;

    const { busy, items } = queue;
    const settled = !busy && items.length > 0;
    useEffect(() => {
        if (settled) onFinished?.(items);
        // Once per batch: when the queue goes from busy to settled.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [settled]);

    const words = (n: number) => `${n.toLocaleString()} ${noun}${n === 1 ? "" : "s"}`;
    const acceptable = staged.filter((file) => validate?.(file) === undefined);
    const skipped = staged.length - acceptable.length;
    const wanted = items.filter((i) => i.state !== "rejected");
    const total = wanted.reduce((sum, i) => sum + i.file.size, 0);
    const sent = wanted.reduce((sum, i) => sum + i.file.size * (i.state === "done" || i.state === "failed" ? 1 : i.progress), 0);
    const done = items.filter((i) => i.state === "done").length;
    const problems = items.filter((i) => i.state === "failed" || i.state === "rejected");
    // Sent, but with something to say about it: "already here", for one.
    const noted = items.filter((i) => i.state === "done" && i.message !== undefined);

    return (
        <StepDialog
            open={open}
            onOpenChange={onOpenChange}
            steps={["Choose", "Review", "Upload", "Done"]}
            step={step}
            title={
                step === 0
                    ? `Add ${noun}s`
                    : step === 1
                      ? `${words(acceptable.length)}, ${megabytes(acceptable.reduce((sum, f) => sum + f.size, 0))}`
                      : step === 2
                        ? `Uploading ${Math.min(items.filter((i) => i.state !== "waiting" && i.state !== "uploading").length + 1, items.length)} of ${items.length}`
                        : "Finished"
            }
            description={
                step === 1 ? (
                    <span className={skipped > 0 ? "text-danger" : undefined}>
                        {skipped > 0 ? `${skipped} cannot be uploaded and will be skipped.` : "Leave out any you do not want, then send them."}
                    </span>
                ) : undefined
            }
            banner={
                // By bytes, so one large file does not count the same as one small one.
                <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={total === 0 ? 0 : Math.round((sent / total) * 100)}
                    className={cn("mt-2 h-1 overflow-hidden rounded-full bg-tint-active transition-opacity duration-200", step === 2 ? "opacity-100" : "opacity-0")}
                >
                    <div className="h-full rounded-full bg-accent transition-[width] duration-150 ease-out-notion" style={{ width: `${total === 0 ? 0 : (sent / total) * 100}%` }} />
                </div>
            }
            footer={
                step === 0 ? (
                    <Button onClick={() => onOpenChange(false)}>Cancel</Button>
                ) : step === 1 ? (
                    <>
                        <Button variant="ghost" className="mr-auto" onClick={() => pickFiles(stage, { accept })}>
                            <ImagePlus />
                            Add more
                        </Button>
                        <Button onClick={() => setStaged([])}>Start over</Button>
                        <Button
                            variant="primary"
                            disabled={acceptable.length === 0}
                            onClick={() => {
                                queue.add(acceptable);
                                setStaged([]);
                            }}
                        >
                            Upload {words(acceptable.length)}
                        </Button>
                    </>
                ) : step === 2 ? (
                    <>
                        <span className="mr-auto text-sm text-ink-tertiary">Keep this page open until it finishes.</span>
                        <Button onClick={() => onOpenChange(false)}>Hide</Button>
                    </>
                ) : (
                    <>
                        <Button className="mr-auto" onClick={queue.clear}>
                            <ImagePlus />
                            Upload more
                        </Button>
                        {doneAction ?? (
                            <Button variant="primary" onClick={() => onOpenChange(false)}>
                                Close
                            </Button>
                        )}
                    </>
                )
            }
        >
            {step === 0 && <FileDropArea onFiles={stage} accept={accept} hint={hint} more={more} title={`Drop ${noun}s here`} className="h-full" />}

            {step === 1 && (
                <ul className={TILES}>
                    {staged.map((file) => {
                        const refused = validate?.(file);
                        return (
                            <li key={`${file.name}-${file.size}-${file.lastModified}`} className="group relative">
                                <FilePreview file={file} className={cn("aspect-square rounded-surface", refused !== undefined && "opacity-40")} />
                                {refused !== undefined && (
                                    <span className="absolute inset-x-1.5 top-1.5 flex items-start gap-1 rounded-[0.3125rem] bg-danger-tint px-1.5 py-1 text-caption text-danger backdrop-blur-sm">
                                        <CircleAlert className="mt-px size-3 shrink-0" />
                                        {refused}
                                    </span>
                                )}
                                <button
                                    type="button"
                                    aria-label={`Leave out ${file.name}`}
                                    onClick={() => setStaged((prev) => prev.filter((f) => f !== file))}
                                    className="absolute opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100 top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65"
                                >
                                    <X className="size-3.5" />
                                </button>
                                <p className="mt-1 truncate text-caption text-ink-tertiary">{file.name}</p>
                            </li>
                        );
                    })}
                </ul>
            )}

            {step === 2 && (
                <ul className={TILES}>
                    {items.map((item) => (
                        <Tile key={item.key} item={item} onRetry={() => queue.retry(item.key)} />
                    ))}
                </ul>
            )}

            {step === 3 && (
                <div className="flex h-full flex-col items-center justify-center py-6 text-center">
                    <span className={cn("flex size-14 animate-scale-in items-center justify-center rounded-full", done > 0 ? "bg-tag-green-bg text-tag-green-ink" : "bg-tint-active text-ink-secondary")}>
                        {done > 0 ? <Check className="size-7" /> : <CircleAlert className="size-6" />}
                    </span>
                    <p className="mt-5 text-h2 text-ink">{done > 0 ? `${words(done)} uploaded` : "Nothing was uploaded"}</p>
                    {problems.length > 0 && <p className="mt-1 text-sm text-ink-secondary">{problems.length} could not be uploaded.</p>}
                    {noted.length > 0 && (
                        <ul className="mt-5 w-full max-w-md text-left">
                            {noted.map((item) => (
                                <li key={item.key} className="flex items-center gap-2 py-1 text-sm">
                                    <Info className="size-4 shrink-0 text-ink-tertiary" />
                                    <span className="min-w-0 flex-1 truncate text-ink">{item.file.name}</span>
                                    <span className="shrink-0 text-ink-tertiary">{item.message}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    {problems.length > 0 && (
                        <ul className="mt-5 w-full max-w-md text-left">
                            {problems.map((item) => (
                                <li key={item.key} className="flex items-center gap-2 py-1 text-sm">
                                    <CircleAlert className="size-4 shrink-0 text-danger" />
                                    <span className="min-w-0 flex-1 truncate text-ink">{item.file.name}</span>
                                    <span className="shrink-0 text-ink-tertiary">{item.message}</span>
                                    {item.state === "failed" && (
                                        <Button size="icon-sm" variant="ghost" aria-label={`Retry ${item.file.name}`} onClick={() => queue.retry(item.key)}>
                                            <RotateCw />
                                        </Button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </StepDialog>
    );
}
