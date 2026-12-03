/* Getting files from a person: the system's chooser, a whole folder, or a
   drop. And sending one with progress, which `fetch` cannot report. */

const byName = (files: File[]): File[] => files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

/** The system dialog for files, or for a whole folder. Built on demand: nothing in the page needs to own an <input>. */
export function pickFiles(onPicked: (files: File[]) => void, options: { folder?: boolean; accept?: string } = {}): void {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    if (options.folder) input.webkitdirectory = true;
    else if (options.accept !== undefined) input.accept = options.accept;
    input.onchange = () => onPicked(byName([...(input.files ?? [])]));
    input.click();
}

const fileOf = (entry: FileSystemFileEntry): Promise<File> => new Promise((resolve, reject) => entry.file(resolve, reject));

async function childrenOf(directory: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
    const reader = directory.createReader();
    const all: FileSystemEntry[] = [];
    // readEntries hands back a page at a time and signals the end with an empty one.
    for (;;) {
        const page = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (page.length === 0) return all;
        all.push(...page);
    }
}

async function walk(entry: FileSystemEntry, into: File[]): Promise<void> {
    if (entry.isFile) into.push(await fileOf(entry as FileSystemFileEntry));
    else if (entry.isDirectory) for (const child of await childrenOf(entry as FileSystemDirectoryEntry)) await walk(child, into);
}

/** Everything in a drop: loose files as they are, folders walked to their leaves. Call it in the drop handler itself. */
export async function filesFromDrop(data: DataTransfer): Promise<File[]> {
    // The entries must be taken synchronously; the list is emptied once the event returns.
    const dropped = [...data.items].map((item) => ({ entry: item.webkitGetAsEntry(), file: item.getAsFile() }));
    const files: File[] = [];
    for (const { entry, file } of dropped) {
        if (entry?.isDirectory) await walk(entry, files);
        else if (file !== null) files.push(file);
    }
    return byName(files);
}

/** True for a drag that is carrying files, as opposed to text or an element of the page. */
export const carriesFiles = (event: { dataTransfer: DataTransfer | null }): boolean => event.dataTransfer?.types.includes("Files") ?? false;

/**
 * One request with upload progress, 0 to 1. Resolves with the status and the
 * parsed JSON body whatever the status; rejects only when the connection
 * fails, which is the case worth retrying.
 */
export function sendWithProgress(
    method: string,
    url: string,
    body: Blob | FormData,
    onProgress: (progress: number) => void,
): Promise<{ status: number; body: unknown }> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(method, url);
        xhr.responseType = "json";
        xhr.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total);
        xhr.onload = () => resolve({ status: xhr.status, body: xhr.response });
        xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(new Error("The connection was lost"));
        xhr.send(body);
    });
}
