import { RouteArt } from "@/components/route-art.tsx";
import { SignInScene } from "@/components/sign-in-scene.tsx";
import { useState } from "react";
import { api, signInUrl, type Account } from "./api.ts";
import { Link, navigate } from "./routing.ts";
import { Button, FocusShell, SignInPanel, type SignInMode } from "@kujoforall/paper-ui";
import { Wordmark } from "@/components/wordmark.tsx";

/** What `/api/auth/google/callback` sends back in `?signin=` when it could not sign anyone in. */
const REASONS: Record<string, string> = {
  cancelled: "Sign-in was cancelled. Try again whenever you're ready.",
  expired: "That sign-in took too long or was started in another tab. Please try again.",
  failed: "Google couldn't confirm who you are. Please try again.",
  taken: "That Google account's address belongs to another triptrack account.",
};

/** Where to go once signed in: `?return=` (an invite sends people here with it), else a link into the app that landed here, else home. */
function destination(): string {
  const asked = new URLSearchParams(window.location.search).get("return");
  if (asked !== null && asked.startsWith("/") && !asked.startsWith("//")) return asked;
  return window.location.pathname === "/login" ? "/" : window.location.pathname;
}

/* Google or an email and password (ADR-0025): the kit's SignInPanel. "Start a trip"
   on the front page arrives with ?new, asking for a new account. `onSignedIn` may take
   a moment (the app loads the trips first); the form stays busy until it is done. */
export function AuthScreen({ onSignedIn }: { onSignedIn: (account: Account) => Promise<void> }) {
  const params = new URLSearchParams(window.location.search);
  const startMode: SignInMode = params.has("new") ? "create" : "signIn";
  const [mode, setMode] = useState<SignInMode>(startMode);
  const reason = REASONS[params.get("signin") ?? ""];
  const returnTo = destination();

  return (
    // The kit's FocusShell: the mark, a way back to the front page, and the one task.
    <FocusShell
      brand={
        <Link href="/" className="rounded-control">
          <Wordmark />
        </Link>
      }
      exit={
        <Button variant="ghost" size="sm" asChild>
          <Link href="/">Back</Link>
        </Button>
      }
      // From 64rem: the globe and a piece of the app beside the form.
      aside={<SignInScene />}
    >
      <div className="animate-rise-in">
        <RouteArt color="blue" className="mb-5 h-12 w-48" />
        <h1 className="text-title text-ink">{mode === "create" ? "Start a trip" : "Welcome back"}</h1>
        <p className="mt-1 mb-7 text-ink-secondary">Plan a trip, live it, and keep the record in one place.</p>
        <SignInPanel
          providers={[{ provider: "google", href: signInUrl(returnTo) }]}
          defaultMode={startMode}
          onModeChange={setMode}
          error={reason}
          onPassword={async ({ email, password, creating }) => {
            await onSignedIn(await (creating ? api.register : api.login)(email, password));
            navigate(returnTo);
          }}
        />
      </div>
    </FocusShell>
  );
}
