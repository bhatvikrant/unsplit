import { createAvatar } from "@dicebear/core";
import * as notionists from "@dicebear/notionists";
import { Check, Shuffle } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { BusyLabel } from "@/components/common/Misc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, SheetAction } from "@/components/ui/responsive-dialog";
import { errorMessage } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Faces per set: three rows of four on a phone, two rows of six on a desktop. */
const COUNT = 12;

/**
 * A Notion-style face (Notionists by Zoish, CC0) on a light disc, as an SVG. The disc is part of the image so the
 * black lines stay readable in dark mode, as a photo would; the app's colour tokens cannot reach inside a stored file.
 */
function face(seed: string) {
  const a = createAvatar(notionists, { seed, size: 160, backgroundColor: ["ebe8e1"], bodyIconProbability: 0 });
  return { svg: a.toString(), uri: a.toDataUri() };
}

/** Pick a drawn face in place of the photo. `onPick` uploads the SVG and makes it the picture; it rejects with the message to show. */
export function AvatarPickerDialog({ userId, onClose, onPick }: { userId: string; onClose: () => void; onPick: (file: File) => Promise<void> }) {
  // Seeded by the account, so the same person opens on the same first set; Shuffle moves on to the next one.
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState(0);
  const [busy, setBusy] = useState(false);
  const faces = useMemo(() => Array.from({ length: COUNT }, (_, i) => face(`${userId}/${round}/${i}`)), [userId, round]);

  const submit = async () => {
    setBusy(true);
    try {
      await onPick(new File([faces[picked].svg], "avatar.svg", { type: "image/svg+xml" }));
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="sm:max-w-md"
        action={
          <SheetAction onClick={() => void submit()} disabled={busy}>
            <BusyLabel busy={busy} idle="Use" pending="Saving…" />
          </SheetAction>
        }
      >
        <DialogHeader>
          <DialogTitle>Pick an avatar</DialogTitle>
          <DialogDescription>A drawn face in place of your photo. Tap one, or shuffle for a new set.</DialogDescription>
        </DialogHeader>
        <div role="radiogroup" aria-label="Avatar" className="grid grid-cols-4 gap-3 py-2 sm:grid-cols-6">
          {faces.map((f, i) => (
            <button
              key={`${round}-${i}`}
              type="button"
              role="radio"
              aria-checked={picked === i}
              aria-label={`Avatar ${i + 1}`}
              onClick={() => setPicked(i)}
              className={cn(
                "pressable relative mx-auto size-16 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring sm:size-14",
                picked === i && "ring-2 ring-text ring-offset-2 ring-offset-surface"
              )}
            >
              <img src={f.uri} alt="" className="size-full rounded-full" />
              {picked === i ? (
                <span className="bg-brand text-on-brand absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full">
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
              ) : null}
            </button>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() => {
            setRound((r) => r + 1);
            setPicked(0);
          }}
        >
          <Shuffle /> Shuffle
        </Button>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={busy} onClick={() => void submit()}>
            <BusyLabel busy={busy} idle="Use this avatar" pending="Saving…" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
