import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme.tsx";
import { Button } from "@/ui/button.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";

/**
 * One button between light and dark, as in the sibling apps. Until it is pressed
 * the app follows the system; pressing it is a choice, and the choice is kept.
 */
export function ThemeToggle() {
  const { resolved, setTheme } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";

  return (
    <Tooltip content="Toggle theme" side="bottom">
      <Button variant="ghost" size="icon-sm" aria-label={`Switch to ${next} mode`} onClick={() => setTheme(next)}>
        {resolved === "dark" ? <Moon /> : <Sun />}
      </Button>
    </Tooltip>
  );
}
