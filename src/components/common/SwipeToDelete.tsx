import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  animate,
  m,
  useMotionValue,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { play } from "@/lib/sound";

/** Width of the Delete button a short swipe uncovers. */
const REVEAL = 88;
/** Swiping this far asks to delete straight away. A fast flick only opens the row: deleting should take a deliberate swipe. */
const FULL = 160;

/**
 * Which row of a list is swiped open, so only one is at a time. `row(id)` gives a row's `open` and
 * `onOpenChange`; `close()` shuts whichever is open (after a confirmation, whether it was taken or not).
 */
export function useSwipedRow() {
  const [swiped, setSwiped] = useState<string | null>(null);
  return {
    row: (id: string) => ({
      open: swiped === id,
      onOpenChange: (o: boolean) => setSwiped(o ? id : null),
    }),
    close: () => setSwiped(null),
  };
}

export type SwipeRowState = ReturnType<ReturnType<typeof useSwipedRow>["row"]>;

/**
 * A list row that slides left to uncover a Delete button, like iOS Mail. A short swipe or a flick
 * leaves it open; a long swipe calls onDelete directly. While open, tapping the row closes it
 * instead of opening it. The parent keeps which row is open, so only one is at a time.
 */
export function SwipeToDelete({
  children,
  open,
  onOpenChange,
  onDelete,
  disabled,
  label = "Delete",
  className,
}: {
  children: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void;
  disabled?: boolean;
  label?: string;
  className?: string;
}) {
  const x = useMotionValue(0);
  const reduce = useReducedMotion();
  const [dragging, setDragging] = useState(false);
  const moved = useRef(false);
  // past FULL, where letting go deletes: a tick marks the moment it locks in
  const armed = useRef(false);

  const settle = (to: number) =>
    animate(
      x,
      to,
      reduce
        ? { duration: 0 }
        : { type: "spring", stiffness: 500, damping: 40 },
    );

  useEffect(() => {
    const c = settle(open && !disabled ? -REVEAL : 0);
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, disabled]);

  function end(_: unknown, info: PanInfo) {
    setDragging(false);
    const at = x.get();
    const full = at < -FULL;
    // A flick decides by its direction, either way; a slow drag by where it was let go.
    const flick = Math.abs(info.velocity.x) > 300;
    const next = full || (flick ? info.velocity.x < 0 : at < -REVEAL / 2);
    onOpenChange(next);
    // `open` may not change (still open, still shut), so settle here too
    settle(next ? -REVEAL : 0);
    armed.current = false;
    if (full) onDelete();
  }

  // A drag ends with a click on whatever is under the pointer: swallow it. A tap on an open row closes it.
  function onClickCapture(e: MouseEvent) {
    if (!moved.current && !open) return;
    e.preventDefault();
    e.stopPropagation();
    if (!moved.current) onOpenChange(false);
  }

  if (disabled) return <div className={className}>{children}</div>;

  return (
    <div className={cn("relative overflow-hidden rounded-[10px]", className)}>
      <button
        type="button"
        tabIndex={open ? 0 : -1}
        aria-hidden={!open}
        onClick={onDelete}
        className={cn(
          // The ring is inset and in the label's colour: the wrapper clips an outline, and the grey ring cannot be seen on this fill.
          "bg-destructive absolute inset-y-0 right-0 flex w-[88px] flex-col items-center justify-center gap-0.5 text-xs font-medium text-destructive-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-destructive-foreground focus-visible:ring-inset",
          !open && !dragging && "invisible",
        )}
      >
        <Trash2 className="size-4" />
        {label}
      </button>
      <m.div
        // pinch-zoom named too: "pan-y" alone tells the browser not to zoom a pinch that starts on a row, and rows fill these pages.
        style={{ x, touchAction: "pan-y pinch-zoom" }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -REVEAL, right: 0 }}
        dragElastic={{ left: 0.6, right: 0 }}
        dragMomentum={false}
        onPointerDownCapture={() => {
          moved.current = false;
        }}
        onDragStart={() => {
          moved.current = true;
          setDragging(true);
        }}
        onDrag={() => {
          const a = x.get() < -FULL;
          if (a !== armed.current) {
            armed.current = a;
            if (a) play("tick");
          }
        }}
        onDragEnd={end}
        onClickCapture={onClickCapture}
        className="bg-surface relative"
      >
        {/* Rows are links: without this a mouse drag starts the browser's own link drag and the swipe never begins. */}
        <div onDragStart={(e) => e.preventDefault()}>{children}</div>
      </m.div>
    </div>
  );
}
