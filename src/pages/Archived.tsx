import { useMutation, useQuery } from "@/lib/convex";
import { Archive, ArchiveRestore } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import { GroupAvatar, UserAvatar } from "@/components/common/Avatars";
import { EmptyState, PageHeader, RowSkeleton, Section } from "@/components/common/Misc";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/format";

/** The groups and friends the person archived: out of their lists and pickers, one tap from coming back. */
export function ArchivedPage() {
  const allGroups = useQuery(api.groups.list);
  const allFriends = useQuery(api.friends.list);
  const setGroup = useMutation(api.groups.setArchived);
  const setFriend = useMutation(api.friends.setArchived);
  const groups = (allGroups ?? []).filter((g) => g.archived);
  const friends = (allFriends ?? []).filter((f) => f.archived);
  const failed = (e: unknown) => toast.error(errorMessage(e));
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader back={{ to: "/account", label: "More" }} title="Archived" subtitle="Out of your lists, and only yours. Balances count as before." />
      {/* Offline, one list may be cached and the other never fetched: show what we have. */}
      {allGroups === undefined && allFriends === undefined ? (
        <RowSkeleton />
      ) : groups.length === 0 && friends.length === 0 ? (
        <EmptyState icon={Archive} title="Nothing archived" description="Archive a group from its settings, or a friend from their page." />
      ) : (
        <>
          {groups.length > 0 ? (
            <Section title="Groups">
              <ul className="divide-y">
                {groups.map((g) => (
                  <Row key={g._id} to={`/groups/${g._id}`} avatar={<GroupAvatar group={g} size="sm" />} name={g.name} onUnarchive={() => setGroup({ groupId: g._id, archived: false }).catch(failed)} />
                ))}
              </ul>
            </Section>
          ) : null}
          {friends.length > 0 ? (
            <Section title="Friends">
              <ul className="divide-y">
                {friends.map((f) => (
                  <Row key={f.user._id} to={`/friends/${f.user._id}`} avatar={<UserAvatar user={f.user} size="sm" />} name={f.user.name} onUnarchive={() => setFriend({ friendId: f.user._id, archived: false }).catch(failed)} />
                ))}
              </ul>
            </Section>
          ) : null}
        </>
      )}
    </div>
  );
}

function Row({ to, avatar, name, onUnarchive }: { to: string; avatar: ReactNode; name: string; onUnarchive: () => void }) {
  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <Link to={to} className="flex min-w-0 flex-1 items-center gap-3 outline-none focus-visible:underline">
        {avatar}
        <span className="truncate text-sm font-medium">{name}</span>
      </Link>
      <Button size="sm" variant="outline" onClick={onUnarchive}>
        <ArchiveRestore /> Unarchive
      </Button>
    </li>
  );
}
