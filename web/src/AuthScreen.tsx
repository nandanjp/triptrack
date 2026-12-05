import { RouteArt } from "@/components/route-art.tsx";
import { SignInScene } from "@/components/sign-in-scene.tsx";
import { useState } from "react";
import { api, type Account } from "./api.ts";
import { Link } from "./routing.ts";
import { Button, Callout, Field, FocusShell, Input } from "@kujoforall/paper-ui";

const MIN_PASSWORD_LENGTH = 12;

export function AuthScreen({ onSignedIn }: { onSignedIn: (account: Account) => void }) {
  // "Start a trip" on the front page arrives here asking for a new account.
  const [mode, setMode] = useState<"signIn" | "create">(window.location.search.includes("new") ? "create" : "signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const creating = mode === "create";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      onSignedIn(await (creating ? api.register : api.login)(email, password));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    // The kit's FocusShell: the mark, a way back to the front page, and the one task.
    <FocusShell
      brand={
        <Link href="/" className="flex items-center gap-2 rounded-control font-semibold">
          <span className="flex size-6 items-center justify-center rounded-control bg-accent-solid text-sm font-bold text-accent-ink">T</span>
          triptrack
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
        <h1 className="text-title text-ink">{creating ? "Start a trip" : "Welcome back"}</h1>
        <p className="mt-1 mb-7 text-ink-secondary">
          Plan a trip, live it, and keep the record in one place.
        </p>

        <form onSubmit={submit} className="grid gap-4">
          <Field label="Email">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
          </Field>

          <Field
            label="Password"
            hint={creating ? `At least ${MIN_PASSWORD_LENGTH} characters.` : undefined}
          >
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={MIN_PASSWORD_LENGTH}
              autoComplete={creating ? "new-password" : "current-password"}
            />
          </Field>

          {/* The button says what happens, and keeps that name through the flow. */}
          <Button type="submit" variant="primary" size="lg" loading={busy}>
            {creating ? "Create account" : "Sign in"}
          </Button>

          {error !== null && (
        <Callout tone="danger" role="alert">
          {error}
        </Callout>
      )}
        </form>

        <Button
          variant="link"
          size="sm"
          className="mt-5 px-0"
          onClick={() => {
            setMode(creating ? "signIn" : "create");
            setError(null);
          }}
        >
          {creating ? "I already have an account" : "Create an account"}
        </Button>
      </div>
    </FocusShell>
  );
}
