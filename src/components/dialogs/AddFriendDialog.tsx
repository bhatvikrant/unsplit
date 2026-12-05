import { useNavigate } from "react-router";
import { BusyLabel } from "@/components/common/Misc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, SheetAction } from "@/components/ui/responsive-dialog";
import { FriendFormFields, useFriendForm } from "./FriendForm";

export function AddFriendDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const form = useFriendForm({
    onAdded: (id) => {
      onClose();
      navigate(`/friends/${id}`);
    },
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm" size="full" action={<SheetAction onClick={() => void form.submit()} disabled={!form.canSubmit}><BusyLabel busy={form.busy} idle="Add" pending="Adding…" /></SheetAction>}>
        <DialogHeader>
          <DialogTitle>Add a friend</DialogTitle>
          <DialogDescription>Share expenses with someone outside a group.</DialogDescription>
        </DialogHeader>
        <div className="mt-4">
          <FriendFormFields form={form} />
        </div>
        <DialogFooter className="mt-5">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={!form.canSubmit} onClick={() => void form.submit()}>
            <BusyLabel busy={form.busy} idle="Add friend" pending="Adding…" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
