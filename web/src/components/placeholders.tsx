import { Button, ErrorState, Skeleton as Bone } from "@kujoforall/paper-ui";
import { Deferred } from "./loading.tsx";

/**
 * Wrapped in Deferred, so a load that finishes quickly — which is most of them
 * — shows nothing at all rather than flashing a placeholder in and straight
 * back out.
 */
export const ListPlaceholder = ({ rows = 3 }: { rows?: number }) => (
  <Deferred>
    <div className="grid gap-2" aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }, (_, i) => (
        <Bone key={i} className="h-10 w-full" />
      ))}
    </div>
  </Deferred>
);

export const PagePlaceholder = () => (
  <Deferred>
    <div className="grid gap-6" aria-busy="true" aria-live="polite">
      <div className="grid gap-2">
        <Bone className="h-11 w-64" />
        <Bone className="h-4 w-72" />
      </div>
      <Bone className="h-9 w-full max-w-sm" />
      <div className="grid gap-2">
        <Bone className="h-24 w-full" />
        <Bone className="h-24 w-full" />
      </div>
    </div>
  </Deferred>
);

/** What a page shows when its data could not be loaded: the kit's ErrorState, and a retry. */
export const LoadFailed = ({ what, error, retry }: { what: string; error: string; retry: () => void }) => (
  <ErrorState title={`${what} could not be loaded`} description="It may be a moment's trouble on the server. Try again." detail={error} action={<Button onClick={retry}>Try again</Button>} />
);
