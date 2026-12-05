import { useCallback, useEffect, useRef, useState } from "react";
import { isSafeUrl, type Block } from "../../../src/documents/model.ts";
import { photoUrl } from "../api.ts";
import { uploadPhoto } from "@/lib/photo-prep.ts";
import { Button, Callout, ErrorState, SaveStatus, Skeleton } from "@kujoforall/paper-ui";
import { type CheckLink, DocumentEditor, type UploadImage } from "@kujoforall/paper-ui/editor";
import { documentSaver, type DocumentSaveState } from "./document-saver.ts";
import { fromKit, toKit } from "./trip-blocks.ts";
import { tripImageExtras } from "./trip-picture.tsx";
import { Deferred } from "@/components/loading.tsx";

/** What the document is about: it decides where pictures are kept and where saves go. */
type DocumentOwner = { tripId: string; kind: "days" | "bookings"; id: string };

type Loaded = { blocks: Block[]; revision: number; generation: number };

const documentUrl = (owner: DocumentOwner) => `/api/trips/${owner.tripId}/${owner.kind}/${owner.id}/document`;

/** A picture here is usually one of the trip's photos, so the "/" menu says so. */
const kinds = { hints: { image: "A photo, or a picture from the web" } };

/** The server takes web and mail addresses only (src/documents/schema.ts); refused here, it is said why. */
const checkLink: CheckLink = (url) => (isSafeUrl(url) ? null : "That needs to be a web address, starting http:// or https://.");

/**
 * A day's or a booking's document: the kit's editor (ADR-0022), saved this app's
 * way (ADR-0020). Loads once; afterwards the page is the truth and the server is
 * kept in step, until someone else's save gets there first.
 */
export function TripDocument({ owner }: { owner: DocumentOwner }) {
  const [doc, setDoc] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<DocumentSaveState>({ kind: "saved" });
  // Whether anything has been sent yet, so the status says nothing on a page just opened.
  const edited = useRef(false);
  if (state.kind === "saving") edited.current = true;

  useEffect(() => {
    fetch(documentUrl(owner))
      .then(async (res) => {
        const body = (await res.json()) as { blocks: Block[]; revision: number; error?: string };
        if (!res.ok) throw new Error(body.error ?? res.statusText);
        setDoc({ blocks: body.blocks, revision: body.revision, generation: 0 });
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [owner.tripId, owner.kind, owner.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error !== null) return <ErrorState compact title="The notes could not be loaded" detail={error} action={<Button onClick={() => window.location.reload()}>Try again</Button>} />;
  if (doc === null)
    return (
      <Deferred>
        <Skeleton className="h-24" />
      </Deferred>
    );

  return (
    <div className="relative">
      {state.kind === "conflict" && (
        <Callout tone="warning" role="alert" className="mb-3 ml-12 max-sm:ml-0">
          <div className="flex flex-wrap items-center gap-3">
            <span className="min-w-0 flex-1">Someone else on the trip changed this page while you were writing, so your latest changes were not saved.</span>
            <Button
              size="sm"
              onClick={() => {
                // Their version replaces this one; a new generation remounts the editor on it.
                setDoc({ blocks: state.blocks, revision: state.revision, generation: doc.generation + 1 });
                setState({ kind: "saved" });
              }}
            >
              Show their version
            </Button>
          </div>
        </Callout>
      )}
      {state.kind === "failed" && (
        <Callout tone="danger" role="alert" className="mb-3 ml-12 max-sm:ml-0">
          A change could not be saved ({state.message}). It will be tried again with your next edit.
        </Callout>
      )}
      <Editing key={doc.generation} owner={owner} doc={doc} onState={setState} />
      {/* The kit's save status: quiet until the first edit is sent, then saving and saved. */}
      <SaveStatus state={state.kind === "saving" ? "saving" : state.kind === "failed" ? "error" : edited.current ? "saved" : "idle"} className="absolute top-0 right-0" />
    </div>
  );
}

/** One version of the document being edited; replaced whole when the owner takes someone else's. */
function Editing({ owner, doc, onState }: { owner: DocumentOwner; doc: Loaded; onState: (state: DocumentSaveState) => void }) {
  const { tripId, kind, id } = owner;
  // Fixed for the life of this version: the editor reads its initial blocks and extensions once.
  const [saver] = useState(() => documentSaver({ url: documentUrl(owner), revision: doc.revision, onState }));
  const [initial] = useState(() => toKit(doc.blocks, (photoId) => photoUrl(tripId, photoId, "display")));
  const [imageExtras] = useState(() => tripImageExtras(tripId));

  // Typing that has not been saved yet must not be lost to a closed tab or a new page,
  // nor to a phone putting the tab away: it may never fire pagehide after that.
  useEffect(() => {
    const flush = () => void saver.flush(true);
    const onHidden = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHidden);
      flush();
    };
  }, [saver]);

  // A picture chosen or dropped in is kept as one of the trip's photos, out of the gallery (ADR-0020).
  const uploadImage = useCallback<UploadImage>(
    async (file, progress) => {
      const photo = await uploadPhoto(tripId, file, { gallery: false, ...(kind === "days" ? { dayId: id } : {}) }, progress);
      return { src: photoUrl(tripId, photo.id, "display"), ref: photo.id, aspect: photo.width / photo.height };
    },
    [tripId, kind, id],
  );

  return (
    <DocumentEditor
      initial={initial}
      onChange={(blocks, cause) => saver.change(fromKit(blocks), cause)}
      uploadImage={uploadImage}
      checkLink={checkLink}
      imageExtras={imageExtras}
      kinds={kinds}
      placeholder="Write about it, or type “/” for pictures, video and links"
    />
  );
}
