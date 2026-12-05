import type { ReactNode } from "react";
import { Sheet as KitSheet, SheetContent, SheetTitle } from "@kujoforall/paper-ui";

/** The sidebar on a phone: the kit's sheet, from the left edge. */
export function Sheet({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; children: ReactNode }) {
  return (
    <KitSheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" showClose={false} aria-describedby={undefined} className="w-72 max-w-[85vw] p-0 md:hidden">
        <SheetTitle className="sr-only">{title}</SheetTitle>
        {children}
      </SheetContent>
    </KitSheet>
  );
}
