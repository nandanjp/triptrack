import { ChevronsUpDown } from "lucide-react";
import { useEffect, useState } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@kujoforall/paper-ui";
import { type Accent, ACCENT_KEY, ACCENTS } from "@kujoforall/paper-ui/lib/accent";

const label = (accent: Accent) => accent.charAt(0).toUpperCase() + accent.slice(1);

// A dot in a theme's colour. It carries its own data-accent, so it shows that
// theme's colour in whichever mode is on, whatever the page's theme is. Paper has no
// colour of its own, so its dot is a plain one with a ring.
function Swatch({ accent }: { accent: Accent }) {
  if (accent === "paper") return <span className="size-3 shrink-0 rounded-full bg-tag-gray-bg shadow-[inset_0_0_0_1px_var(--hairline-strong)]" />;
  return <span data-accent={accent} className="size-3 shrink-0 rounded-full bg-accent" />;
}

/* The colour theme: which colour titles, markers and controls take, and the wash it
   gives every surface, so the background matches. Separate from light and dark, and
   remembered per browser. One row in the sidebar shows the current theme and opens
   the list of them. */
export function ColourPicker() {
  const [accent, setAccent] = useState<Accent>("paper");

  // The <head> script has already applied the stored choice; this only reads it back.
  useEffect(() => {
    const stored = document.documentElement.dataset.accent as Accent | undefined;
    if (stored && ACCENTS.includes(stored)) setAccent(stored);
  }, []);

  const choose = (next: Accent) => {
    setAccent(next);
    // Paper is the absence of a theme, so the stylesheet's defaults apply.
    if (next === "paper") delete document.documentElement.dataset.accent;
    else document.documentElement.dataset.accent = next;
    try {
      localStorage.setItem(ACCENT_KEY, next);
    } catch {
      // Private mode: the choice lasts for this page view only.
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Colour theme: ${label(accent)}`}
          className="flex h-7.5 w-full items-center gap-2 rounded-control px-2 text-sm font-medium text-ink-secondary transition-colors duration-100 hover:bg-tint-hover data-[state=open]:bg-tint-hover"
        >
          <span className="flex size-5 items-center justify-center">
            <Swatch accent={accent} />
          </span>
          <span className="min-w-0 flex-1 truncate text-left">Colour</span>
          <span className="text-ink-tertiary">{label(accent)}</span>
          <ChevronsUpDown className="size-3.5 text-ink-tertiary" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-[var(--radix-dropdown-menu-trigger-width)]">
        <DropdownMenuLabel>Colour theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={accent} onValueChange={(next) => choose(next as Accent)}>
          {ACCENTS.map((a) => (
            <DropdownMenuRadioItem key={a} value={a}>
              <Swatch accent={a} />
              {label(a)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
