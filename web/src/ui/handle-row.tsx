import { GripVertical, Plus } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/ui/dropdown-menu.tsx";
import { cn } from "@/lib/utils.ts";

const control =
  "flex h-6 items-center justify-center rounded-control text-ink-tertiary transition-colors duration-100 hover:bg-tint-hover [&_svg]:size-4";

export type DropSide = "before" | "after";

/* A row with Notion's two margin controls, shown on hover to its left: "+" to add
   below, and a grip that drags the row and, on a click, opens its menu. Together
   they are 46px wide, so whatever holds the row leaves that much room to its left
   (DocumentEditor's gutter is 3rem). Not shown on phones, which cannot hover.

   Dragging is the browser's own drag and drop, so it works with a mouse and not on
   touch screens. The row reports which half the pointer is over; the owner decides
   what a drop means and tells the row where to draw the line (`drop`).

   Nest rows as siblings, not inside one another: put a row's children after this
   element, or hovering a child lights up its parent's controls too. */
export function HandleRow({
  children,
  className,
  onAdd,
  menu,
  dragging,
  onDragStart,
  onDragEnd,
  onDragOverSide,
  onDrop,
  drop,
}: {
  children: ReactNode;
  className?: string;
  onAdd?: () => void;
  // DropdownMenuItem elements for the grip's menu.
  menu?: ReactNode;
  // True while any row is being dragged, so this one accepts the drop.
  dragging?: boolean;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onDragOverSide?: (side: DropSide) => void;
  onDrop?: () => void;
  // Where to draw the drop line on this row, if at all.
  drop?: DropSide | null;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <div
      ref={row}
      className={cn("group/row relative", className)}
      onDragOver={(e) => {
        if (!dragging) return;
        e.preventDefault();
        e.stopPropagation();
        const box = e.currentTarget.getBoundingClientRect();
        onDragOverSide?.(e.clientY < box.top + box.height / 2 ? "before" : "after");
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onDrop?.();
      }}
    >
      <div
        contentEditable={false}
        data-open={open}
        className="absolute top-0 right-full flex h-[calc(1lh+6px)] items-center pr-1 opacity-0 max-sm:hidden transition-opacity duration-100 group-hover/row:opacity-100 focus-within:opacity-100 data-[open=true]:opacity-100"
      >
        {onAdd && (
          <button type="button" aria-label="Add below" className={cn(control, "w-6")} onClick={onAdd}>
            <Plus />
          </button>
        )}
        <DropdownMenu open={open} onOpenChange={setOpen}>
          {/* The menu is anchored here but opened by the grip's click, because a
            trigger that opens on pointer-down would swallow the drag. */}
          <DropdownMenuTrigger asChild>
            <span className="pointer-events-none absolute inset-y-0 right-1 w-[18px]" />
          </DropdownMenuTrigger>
          <button
            type="button"
            draggable={onDragStart !== undefined}
            aria-label={menu ? "Drag to move, or click for options" : "Drag to move"}
            className={cn(control, "w-[18px] cursor-grab active:cursor-grabbing")}
            onClick={() => menu && setOpen(true)}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", "row");
              if (row.current) e.dataTransfer.setDragImage(row.current, 0, 0);
              onDragStart?.();
            }}
            onDragEnd={onDragEnd}
          >
            <GripVertical />
          </button>
          {menu && <DropdownMenuContent align="start">{menu}</DropdownMenuContent>}
        </DropdownMenu>
      </div>
      {drop && (
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 h-[3px] rounded-full bg-accent/50",
            drop === "before" ? "-top-0.5" : "-bottom-0.5",
          )}
        />
      )}
      {children}
    </div>
  );
}
