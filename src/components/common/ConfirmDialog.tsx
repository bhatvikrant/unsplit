import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export type ConfirmOptions = {
  title: string;
  description?: ReactNode;
  /** Label of the confirming button. */
  action?: string;
  /** Label of the cancelling button. */
  cancel?: string;
  /** Destructive by default: nearly every caller is a delete or something just as final. */
  destructive?: boolean;
  /** For what cannot be taken back and takes much with it: the action stays off until this is typed (in any case), so it cannot be a slip of the thumb. */
  typed?: string;
};

/** What was typed, as it is compared: case and spacing do not count. */
const loose = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

type Confirm = (o: ConfirmOptions) => Promise<boolean>;

const Ctx = createContext<Confirm | null>(null);

/** Destructive actions ask first, in the app's own modal: `if (!(await confirm({ title: "Delete X?" }))) return;` */
export function useConfirm(): Confirm {
  const c = useContext(Ctx);
  if (!c) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return c;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  // Apart from `opts`: the question stays as asked while the dialog fades out, instead of emptying (and its button turning into a red "Delete") mid-exit.
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const held = !!opts?.typed && loose(text) !== loose(opts.typed);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const settle = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOpen(false);
  };

  const confirm = useCallback<Confirm>((o) => {
    // A second question while one is open answers the first with "no".
    resolver.current?.(false);
    setText("");
    setOpts(o);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  return (
    <Ctx.Provider value={confirm}>
      {children}
      {/*
        The other modals are bottom sheets on phones (ui/responsive-dialog.tsx); this one stays a
        centred alert everywhere, on purpose. It is the native pattern for a destructive question
        (iOS and Android both use a centred alert, not a sheet, for "Delete?"), it cannot be
        swiped away by accident mid-question, it never has to stack on top of an open sheet, and
        its two buttons are already full-width tap targets side by side.
      */}
      <AlertDialog open={open} onOpenChange={(o) => !o && settle(false)}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{opts?.title}</AlertDialogTitle>
            {opts?.description ? <AlertDialogDescription>{opts.description}</AlertDialogDescription> : null}
          </AlertDialogHeader>
          {opts?.typed ? (
            <div className="space-y-1.5">
              <Label htmlFor="confirm-typed" className="text-text-muted block leading-5 font-normal">
                Type <span className="text-text font-medium">{opts.typed}</span> to confirm
              </Label>
              <Input id="confirm-typed" value={text} autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !held && settle(true)} />
            </div>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel>{opts?.cancel ?? "Cancel"}</AlertDialogCancel>
            <AlertDialogAction variant={opts?.destructive === false ? "default" : "destructive"} disabled={held} onClick={() => settle(true)}>
              {opts?.action ?? "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Ctx.Provider>
  );
}
