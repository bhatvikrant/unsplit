import { useNavigate } from "react-router";
import { useFriends } from "@/lib/hooks";
import { BusyLabel } from "@/components/common/Misc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, SheetAction } from "@/components/ui/responsive-dialog";
import { GroupFormFields, useGroupForm } from "./GroupForm";

export function CreateGroupDialog({ onClose }: { onClose: () => void }) {
  const friends = useFriends();
  const navigate = useNavigate();
  const form = useGroupForm({
    onCreated: (id) => {
      onClose();
      navigate(`/groups/${id}`);
    },
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
        size="full"
        action={<SheetAction onClick={() => void form.submit()} disabled={!form.canSubmit}><BusyLabel busy={form.busy} idle="Create" pending="Creating…" /></SheetAction>}
      >
        <DialogHeader>
          <DialogTitle>Start a group</DialogTitle>
          <DialogDescription>A place for expenses a set of people share.</DialogDescription>
        </DialogHeader>
        <div className="mt-4">
          <GroupFormFields form={form} friends={friends} />
        </div>
        <DialogFooter className="mt-5">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={!form.canSubmit} onClick={() => void form.submit()}>
            <BusyLabel busy={form.busy} idle="Create group" pending="Creating…" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
