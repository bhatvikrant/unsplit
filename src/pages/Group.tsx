import { useConvex, useMutation, useQuery, useRequireOnline } from "@/lib/convex";
import { ArrowRight, BarChart3, Check, Copy, Download, HandCoins, Link2, Plus, Receipt, RefreshCw, Settings, Sigma, Undo2, UserMinus, UserPlus, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { GroupAvatar, GROUP_TYPE_LABELS, UserAvatar } from "@/components/common/Avatars";
import { ExpenseList } from "@/components/common/ExpenseList";
import { BusyLabel, EmptyState, Field, InfoHint, PageHeader, RowSkeleton, Section } from "@/components/common/Misc";
import { BalanceChip, BalanceSummary, Money } from "@/components/common/Money";
import { SettledBell } from "@/components/common/SettledBell";
import { useDialogs } from "@/components/dialogs/DialogProvider";
import { FormCard } from "@/components/dialogs/FormRows";
import { SplitEditor, SplitMethodRow } from "@/components/dialogs/SplitEditor";
import { emptySplit, fromSpec, toSpec, type SplitState } from "@/components/dialogs/splitState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Picker, PickerItem } from "@/components/ui/picker";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { downloadFile, errorMessage, monthLabel, pluralize, toCsv } from "@/lib/format";
import { COVER_EDGE, uploadImage } from "@/lib/image";
import { useFriends, useLastDefined, useMe } from "@/lib/hooks";
import { useConfirm } from "@/components/common/ConfirmDialog";
import { usePagedExpenses } from "@/lib/usePagedExpenses";
import { cn, isPlainEnter } from "@/lib/utils";
import { Unavailable } from "./NotFound";

type GroupType = "home" | "trip" | "couple" | "other";

function useGroup() {
  const { id } = useParams();
  const groupId = id as Id<"groups">;
  const [failed, setFailed] = useState(false);
  const group = useQuery(api.groups.get, id ? { groupId } : "skip");
  useEffect(() => {
    const t = setTimeout(() => group === undefined && setFailed(true), 8000);
    return () => clearTimeout(t);
  }, [group]);
  return { groupId, group, failed };
}

// Where the tab indicator was as the last group tab's page went away, so the next page's can slide over from there.
let leftNav: { rect: DOMRect; at: number } | null = null;

/**
 * The bar under the open tab. Each tab's page draws its own, which slides over from where the last one was
 * (FLIP with the Web Animations API): it runs on the compositor, so it stays smooth while the new page renders,
 * where a shared-layout animation runs on the main thread and dropped frames.
 */
function NavIndicator() {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const to = el.getBoundingClientRect();
    const from = leftNav && performance.now() - leftNav.at < 200 ? leftNav.rect : null;
    if (from && from.left !== to.left && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.animate([{ transform: `translateX(${from.left - to.left}px) scaleX(${from.width / to.width})` }, { transform: "none" }], { duration: 250, easing: "cubic-bezier(0.77, 0, 0.175, 1)" });
    }
    return () => {
      leftNav = { rect: el.getBoundingClientRect(), at: performance.now() };
    };
  }, []);
  return <span ref={ref} aria-hidden className="bg-brand absolute right-2.5 bottom-[-1px] left-2.5 h-0.5 origin-left rounded-full" />;
}

export function GroupNav({ groupId, current }: { groupId: Id<"groups">; current: "expenses" | "totals" | "charts" | "settings" }) {
  const items = [
    { key: "expenses", to: `/groups/${groupId}`, label: "Expenses", icon: Receipt },
    { key: "totals", to: `/groups/${groupId}/totals`, label: "Totals", icon: Sigma },
    { key: "charts", to: `/groups/${groupId}/charts`, label: "Charts", icon: BarChart3 },
    { key: "settings", to: `/groups/${groupId}/settings`, label: "Settings", icon: Settings },
  ] as const;
  // On phones the four tabs share the width, labels only, and nothing scrolls: a strip that
  // overflows by a few pixels pans under every touch. Desktop keeps the icons.
  return (
    <nav className="mb-5 flex overflow-hidden border-b sm:gap-0.5" aria-label="Group sections">
      {items.map((it) => (
        <Link
          key={it.key}
          to={it.to}
          aria-current={current === it.key ? "page" : undefined}
          className={cn(
            "relative flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-t-lg px-1 pt-2 pb-2.5 text-sm font-medium whitespace-nowrap outline-none transition-colors duration-100 focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset active:bg-surface-2 coarse:min-h-11 sm:flex-none sm:px-3",
            current === it.key ? "text-text [&>svg]:text-brand" : "text-text-muted hover:text-text",
          )}
        >
          <it.icon className="hidden size-4 sm:block" />
          <span className="truncate">{it.label}</span>
          {current === it.key ? <NavIndicator /> : null}
        </Link>
      ))}
    </nav>
  );
}

export function GroupPage() {
  const { groupId, group, failed } = useGroup();
  const me = useMe();
  const dialogs = useDialogs();
  const restore = useMutation(api.groups.restore);
  const convex = useConvex();
  const requireOnline = useRequireOnline();
  const { items, hasMore, loadMore, loadingMore } = usePagedExpenses({ groupId });
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

  if (group === undefined) return failed ? <Unavailable /> : <RowSkeleton />;
  const byId = new Map(group.members.map((m) => [m._id, m]));
  const name = (id: string) => (id === me?._id ? "You" : byId.get(id as Id<"users">)?.name ?? "Someone");
  const inviteLink = `${window.location.origin}/join/${group.inviteCode}`;
  const maxNet = Math.max(1, ...group.members.flatMap((x) => Object.values(group.memberNets[x._id] ?? {}).map(Math.abs)));

  const exportCsv = async () => {
    setExporting(true);
    try {
      requireOnline();
      const { headers, rows } = await convex.query(api.exports.csv, { groupId });
      downloadFile(`${group.name.replace(/[^\w-]+/g, "_")}.csv`, toCsv(headers, rows), "text/csv");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      {group.deletedAt ? (
        <div className="bg-negative-soft text-negative mb-4 flex items-center justify-between rounded-md px-3 py-2 text-sm">
          <span>This group was deleted. Its expenses no longer count toward balances.</span>
          <Button size="sm" variant="outline" onClick={() => restore({ groupId }).catch((e) => toast.error(errorMessage(e)))}>
            <Undo2 /> Restore
          </Button>
        </div>
      ) : null}
      <PageHeader
        back={{ to: "/dashboard", label: "Home" }}
        leading={<GroupAvatar group={group} size="lg" />}
        title={group.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>
              {GROUP_TYPE_LABELS[group.type]} · {pluralize(group.members.length, "member")}
              {group.simplifyDebts ? " · simplified debts" : ""}{group.archived ? " · archived" : ""}
            </span>
            <span>·</span>
            <BalanceSummary balances={group.myNet} className="items-start" />
          </span>
        }
        actions={
          !group.deletedAt ? (
            <>
              <Button onClick={() => dialogs.addExpense({ groupId })}>
                <Plus /> Add expense
              </Button>
              <Button variant="secondary" onClick={() => dialogs.settleUp({ groupId })}>
                <HandCoins /> Settle up
              </Button>
            </>
          ) : null
        }
      />
      <GroupNav groupId={groupId} current="expenses" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <ExpenseList
            items={items}
            hasMore={hasMore}
            onLoadMore={loadMore}
            loadingMore={loadingMore}
            empty={
              <EmptyState
                icon={Receipt}
                title="No expenses yet"
                description="Add the first one, or share the invite link so others can join."
                action={
                  !group.deletedAt ? (
                    <Button onClick={() => dialogs.addExpense({ groupId })}>
                      <Plus /> Add expense
                    </Button>
                  ) : undefined
                }
              />
            }
          />
        </div>
        <aside className="space-y-4">
          <Section title="Balances">
            <ul className="px-2 pt-1.5 pb-2">
              {group.members.map((m) => {
                const nets = group.memberNets[m._id] ?? {};
                const main = Object.entries(nets).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
                return (
                  <li key={m._id} className="grid grid-cols-[28px_1fr_auto] items-center gap-x-2.5 px-2 py-1.5">
                    <UserAvatar user={m} size="sm" className="size-7 text-[10px]" />
                    <span className="min-w-0 truncate text-sm font-medium">{m._id === me?._id ? "You" : m.name}</span>
                    <BalanceChip balances={nets} plain />
                    <div className="bg-surface-2 col-start-2 col-end-4 mt-1.5 h-1 overflow-hidden rounded-full">
                      {main && main[1] !== 0 ? (
                        <div
                          className={cn("h-full origin-left rounded-full transition-transform duration-300 ease-out-strong", main[1] > 0 ? "bg-owed" : "bg-owe")}
                          style={{ transform: `scaleX(${Math.max(0.06, Math.abs(main[1]) / maxNet)})` }}
                        />
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            {group.debts.length > 0 ? (
              <ul className="space-y-0.5 border-t px-2 py-2 text-footnote">
                {group.debts.map((d, i) => (
                  <li key={i} className="hover:bg-surface-2 coarse:min-h-11 coarse:py-0 flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition-colors duration-100">
                    {/* "You" never shrinks: a long name beside it would squeeze it to "Y…". */}
                    <span className={cn("truncate", d.from === me?._id && "shrink-0 font-medium")}>{name(d.from)}</span>
                    <ArrowRight className="text-text-faint size-3.5 shrink-0" />
                    <span className={cn("truncate", d.to === me?._id && "shrink-0 font-medium")}>{name(d.to)}</span>
                    <Money minor={d.amountMinor} currency={d.currency} className="ml-auto font-semibold tracking-[-0.01em]" />
                    {!group.deletedAt ? (
                      <button
                        type="button"
                        className={cn(
                          "active:bg-surface-2 coarse:self-stretch coarse:-mr-1 coarse:px-2 ml-1 rounded-md text-xs font-semibold transition-colors duration-100 hover:underline",
                          d.from === me?._id || d.to === me?._id ? "text-brand" : "text-text-faint",
                        )}
                        onClick={() => dialogs.settleUp({ groupId, payerId: d.from as Id<"users">, payeeId: d.to as Id<"users">, amountMinor: d.amountMinor, currency: d.currency })}
                      >
                        {d.from === me?._id ? "Settle" : "Record"}
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-text-faint flex items-center gap-1.5 border-t px-4 py-3 text-xs">
                <SettledBell className="text-brand text-sm" /> Everyone is settled up.
              </p>
            )}
          </Section>

          {group.whiteboard ? (
            <Section title="Whiteboard">
              <p className="px-4 py-3 text-sm whitespace-pre-wrap">{group.whiteboard}</p>
            </Section>
          ) : null}

          <Section title="Invite link">
            {!group.inviteCode ? (
              <p className="text-text-faint px-4 py-3 text-xs">The invite link appears once this group has synced.</p>
            ) : (
            <div className="flex items-center gap-2 py-2 pr-2 pl-4">
              <Link2 className="text-text-faint size-4 shrink-0" />
              <code className="text-text-muted min-w-0 flex-1 truncate text-xs">{inviteLink.replace(/^https?:\/\//, "")}</code>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Copy invite link"
                onClick={() =>
                  navigator.clipboard.writeText(inviteLink).then(
                    () => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    },
                    () => toast.error("Couldn’t copy the link"),
                  )
                }
              >
                {copied ? <Check className="text-positive" /> : <Copy />}
              </Button>
              {/* Always mounted, so the text arriving is announced: the tick alone says nothing to a screen reader. */}
              <span role="status" className="sr-only">{copied ? "Link copied" : ""}</span>
            </div>
            )}
          </Section>

          <div className="flex flex-col gap-0.5 px-1">
            <Button variant="ghost" size="sm" className="justify-start" disabled={exporting} onClick={() => void exportCsv()}>
              <Download /> {exporting ? "Exporting…" : "Export as spreadsheet"}
            </Button>
            {!group.deletedAt ? (
              <Button variant="ghost" size="sm" className="justify-start" onClick={() => dialogs.convertCurrency({ groupId })}>
                <RefreshCw /> Convert to one currency
              </Button>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}

export function GroupTotals() {
  const { groupId, group, failed } = useGroup();
  const [month, setMonth] = useState<string>("all");
  const totals = useLastDefined(useQuery(api.groups.totals, { groupId, month: month === "all" ? undefined : month, tzOffset: new Date().getTimezoneOffset() }));
  if (group === undefined) return failed ? <Unavailable /> : <RowSkeleton />;
  const metrics = [
    ["groupSpending", "Total group spending"],
    ["youPaid", "Total you paid for"],
    ["yourShare", "Your total share"],
    ["paymentsMade", "Payments you made"],
    ["paymentsReceived", "Payments you received"],
    ["change", "Change in your balance"],
  ] as const;
  return (
    <div>
      <PageHeader back={{ to: "/dashboard", label: "Home" }} leading={<GroupAvatar group={group} size="lg" />} title={group.name} subtitle="Totals" />
      <GroupNav groupId={groupId} current="totals" />
      <div className="mb-4 flex items-center gap-2">
        <Picker value={month} onValueChange={setMonth} aria-label="Period" className="w-48">
          <PickerItem value="all">All time</PickerItem>
          {totals?.months.map((m) => (
            <PickerItem key={m} value={m}>
              {monthLabel(m)}
            </PickerItem>
          ))}
        </Picker>
      </div>
      {totals === undefined ? (
        <RowSkeleton />
      ) : Object.keys(totals.totals).length === 0 ? (
        <EmptyState icon={Sigma} title="Nothing in this period" description="Totals cover expenses and payments dated in the period you pick." />
      ) : (
        Object.entries(totals.totals).map(([currency, t]) => (
          <div key={currency} className="mb-6">
            {Object.keys(totals.totals).length > 1 ? <h2 className="text-text-muted mb-2 text-sm font-medium">{currency}</h2> : null}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {metrics.map(([k, label]) => (
                <div key={k} className="card p-4">
                  <div className="text-text-muted text-xs font-medium">{label}</div>
                  <div className="mt-1 text-xl font-semibold tracking-[-0.02em]">
                    <Money minor={t[k]} currency={currency} tone={k === "change" ? "auto" : "neutral"} signDisplay={k === "change" ? "exceptZero" : "auto"} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export function GroupSettings() {
  const { groupId, group, failed } = useGroup();
  const me = useMe();
  const navigate = useNavigate();
  const update = useMutation(api.groups.update);
  const addMember = useMutation(api.groups.addMember);
  const removeMember = useMutation(api.groups.removeMember);
  const remove = useMutation(api.groups.remove);
  const setArchived = useMutation(api.groups.setArchived);
  const regenerate = useMutation(api.groups.regenerateInvite);
  const confirm = useConfirm();
  const uploadUrl = useMutation(api.files.generateUploadUrl);
  const friends = useFriends();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<GroupType>("other");
  const [whiteboard, setWhiteboard] = useState("");
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [pickFriend, setPickFriend] = useState("");
  const [split, setSplit] = useState<SplitState | null>(null);
  const [defaultOn, setDefaultOn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [uploading, setUploading] = useState(false);
  const deleting = useRef(false);
  const loaded = useRef(false);

  const memberIds = useMemo(() => group?.members.map((m) => m._id) ?? [], [group]);
  useLayoutEffect(() => {
    if (!group || loaded.current) return;
    loaded.current = true;
    setName(group.name);
    setType(group.type);
    setWhiteboard(group.whiteboard);
    setDefaultOn(Boolean(group.defaultSplit));
    setSplit(group.defaultSplit ? fromSpec(group.defaultSplit, memberIds, group.lastCurrency ?? "USD", (m) => String(m / 100)) : emptySplit(memberIds));
  }, [group, memberIds]);
  // A default split can only be equal, by percentages or by shares.
  const defaultState = split && (split.method === "equal" || split.method === "percent" || split.method === "shares" ? split : { ...split, method: "equal" as const });

  if (group === undefined) return failed ? <Unavailable /> : <RowSkeleton />;

  const save = async (patch: Omit<Parameters<typeof update>[0], "groupId">) => {
    setSaving(true);
    try {
      await update({ groupId, ...patch });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const saveDefaultSplit = async () => {
    if (!defaultOn) return save({ defaultSplit: null });
    if (!split) return;
    try {
      const spec = toSpec(split, group.lastCurrency ?? "USD");
      if (spec.method === "exact" || spec.method === "adjustment" || spec.method === "reimbursement" || spec.method === "itemized") {
        return toast.error("A default split can be equal, by percentages or by shares.");
      }
      await save({ defaultSplit: spec as never });
    } catch (e) {
      toast.error(typeof e === "string" ? e : errorMessage(e));
    }
  };

  const onCover = async (file: File) => {
    setUploading(true);
    try {
      const { storageId } = await uploadImage(uploadUrl, file, COVER_EDGE);
      await save({ coverId: storageId });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const notMembers = (friends ?? []).filter((f) => !memberIds.includes(f.user._id));

  return (
    <div className="max-w-2xl">
      <PageHeader back={{ to: "/dashboard", label: "Home" }} leading={<GroupAvatar group={group} size="lg" />} title={group.name} subtitle="Settings" />
      <GroupNav groupId={groupId} current="settings" />
      <div className="space-y-5">
        <Section title="About">
          <div className="space-y-4 p-4">
            <div className="flex items-center gap-4">
              <GroupAvatar group={{ ...group, name }} size="xl" />
              <div className="space-x-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = ""; // so choosing the same photo again fires change
                    if (f) void onCover(f);
                  }}
                />
                <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                  <BusyLabel busy={uploading} idle="Upload cover" pending="Uploading…" />
                </Button>
                {group.coverUrl ? (
                  <Button type="button" variant="ghost" size="sm" onClick={async () => (await confirm({ title: "Remove the cover photo?", action: "Remove" })) && save({ coverId: null })}>
                    Remove
                  </Button>
                ) : null}
              </div>
            </div>
            <Field label="Name" htmlFor="gname">
              <Input id="gname" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onBlur={() => { if (!name.trim()) setName(group.name); else if (name !== group.name) void save({ name }); }} onKeyDown={(e) => isPlainEnter(e) && e.currentTarget.blur()} />
            </Field>
            <div className="space-y-1.5">
              <div className="flex items-center gap-1 text-sm font-medium">
                Type <InfoHint text="Only picks the group’s icon. Splits, balances and settings work the same for every type." />
              </div>
              <RadioGroup
                aria-label="Type"
                value={type}
                onValueChange={(v) => {
                  setType(v as GroupType);
                  void save({ type: v as GroupType });
                }}
                className="grid grid-cols-4 gap-2"
              >
                {(Object.keys(GROUP_TYPE_LABELS) as GroupType[]).map((t) => (
                  <label key={t} className="pressable relative shadow-ring hover:bg-surface-2 has-data-[state=checked]:bg-brand-soft has-data-[state=checked]:text-brand-ink has-data-[state=checked]:shadow-[0_0_0_1px_var(--brand)] has-focus-visible:ring-[3px] has-focus-visible:ring-ring flex cursor-pointer items-center justify-center rounded-[10px] px-2 py-2 text-sm font-medium coarse:min-h-11">
                    {/* The radio fills its card: on focus the browser then scrolls the whole card clear of the bars, not a dot in its middle (index.css, scroll-margin). Its dot takes no press: Safari keeps Shift+Tab on a radio pressed there. */}
                    <RadioGroupItem value={t} className="absolute inset-0 size-full opacity-0 [&_svg]:pointer-events-none" />
                    {GROUP_TYPE_LABELS[t]}
                  </label>
                ))}
              </RadioGroup>
            </div>
          </div>
        </Section>

        <Section title="Members">
          <ul className="divide-y">
            {group.members.map((m) => (
              <li key={m._id} className="flex items-center gap-3 px-4 py-2.5">
                <UserAvatar user={m} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">
                    {m.name} {m._id === me?._id ? <span className="text-text-faint font-normal">(you)</span> : null}
                  </div>
                  <div className="text-text-faint truncate text-xs">{m.isPlaceholder ? "Hasn’t joined yet" : m.email}</div>
                </div>
                <BalanceSummary balances={group.memberNets[m._id] ?? {}} compact className="text-xs" />
                {group.members.length > 1 ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={m._id === me?._id ? "Leave group" : `Remove ${m.name}`}
                    title={m._id === me?._id ? "Leave group" : "Remove from group"}
                    onClick={async () => {
                      const leaving = m._id === me?._id;
                      const ok = await confirm({
                        title: leaving ? `Leave “${group.name}”?` : `Remove ${m.name} from the group?`,
                        description: leaving ? "You can only come back through an invite link." : "They lose access to the group. Past expenses stay as they are.",
                        action: leaving ? "Leave" : "Remove",
                      });
                      if (!ok) return;
                      try {
                        await removeMember({ groupId, userId: m._id });
                        if (m._id === me?._id) {
                          navigate("/dashboard");
                        }
                      } catch (e) {
                        toast.error(errorMessage(e));
                      }
                    }}
                  >
                    <UserMinus />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="space-y-2 border-t p-4">
            {notMembers.length > 0 ? (
              <div className="flex gap-2">
                <Picker value={pickFriend} onValueChange={setPickFriend} aria-label="Add a friend" placeholder="Add an existing friend" className="flex-1">
                  {notMembers.map((f) => (
                    <PickerItem key={f.user._id} value={f.user._id} icon={<UserAvatar user={f.user} size="xs" />}>
                      {f.user.name}
                    </PickerItem>
                  ))}
                </Picker>
                <Button
                  variant="secondary"
                  disabled={!pickFriend || adding}
                  onClick={async () => {
                    setAdding(true);
                    try {
                      await addMember({ groupId, member: { userId: pickFriend as Id<"users"> } });
                      setPickFriend("");
                    } catch (e) {
                      toast.error(errorMessage(e));
                    } finally {
                      setAdding(false);
                    }
                  }}
                >
                  <UserPlus /> Add
                </Button>
              </div>
            ) : null}
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={async (e) => {
                e.preventDefault();
                if (adding) return;
                setAdding(true);
                try {
                  await addMember({ groupId, member: { name: newName || undefined, email: newEmail || undefined } });
                  setNewName("");
                  setNewEmail("");
                } catch (err) {
                  toast.error(errorMessage(err));
                } finally {
                  setAdding(false);
                }
              }}
            >
              <Input placeholder="Name" aria-label="New member name" maxLength={80} value={newName} onChange={(e) => setNewName(e.target.value)} />
              <Input placeholder="Email (optional)" type="email" aria-label="New member email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
              <Button type="submit" variant="secondary" disabled={(!newName.trim() && !newEmail.trim()) || adding}>
                <UserPlus /> Invite
              </Button>
            </form>
            <p className="text-text-faint text-xs">Members can only be removed once they’re settled up in this group.</p>
          </div>
        </Section>

        <Section title="Balances">
          <label className="flex items-center justify-between gap-3 p-4 text-sm">
            <span>
              <span className="font-medium">Simplify debts</span>
              <span className="text-text-muted block text-xs">Reshuffles who pays whom so fewer payments settle everyone. Totals never change. Anyone in the group can switch this.</span>
            </span>
            <Switch size="touch" checked={group.simplifyDebts} onCheckedChange={(v) => save({ simplifyDebts: v })} disabled={saving} />
          </label>
          <div className="border-t p-4">
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>
                <span className="font-medium">Default split</span>
                <span className="text-text-muted block text-xs">New expenses in this group start with this split instead of equal.</span>
              </span>
              <Switch size="touch" checked={defaultOn} onCheckedChange={(v) => { setDefaultOn(v); if (!v && group.defaultSplit) void save({ defaultSplit: null }); }} />
            </label>
            {defaultOn && defaultState ? (
              <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); void saveDefaultSplit(); }}>
                <FormCard>
                  <SplitMethodRow state={defaultState} onChange={setSplit} ids={memberIds} currency={group.lastCurrency ?? "USD"} methods={["equal", "percent", "shares"]} />
                </FormCard>
                <SplitEditor state={defaultState} onChange={setSplit} people={group.members} currency={group.lastCurrency ?? "USD"} totalMinor={null} preview={null} />
                <Button type="submit" size="sm" disabled={saving}>
                  Save default split
                </Button>
              </form>
            ) : null}
          </div>
        </Section>

        <Section title="Whiteboard">
          <div className="space-y-2 p-4">
            <Textarea aria-label="Whiteboard" rows={4} maxLength={5000} placeholder="Notes for everyone in the group: the address, the wifi password, who’s bringing what…" value={whiteboard} onChange={(e) => setWhiteboard(e.target.value)} onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && whiteboard !== group.whiteboard) void save({ whiteboard }); }} />
            <Button size="sm" variant="secondary" disabled={saving || whiteboard === group.whiteboard} onClick={() => save({ whiteboard })}>
              Save whiteboard
            </Button>
          </div>
        </Section>

        <Section title="Invite link">
          <div className="flex flex-wrap items-center gap-2 p-4 text-sm">
            {/* Its own full-width line on phones; beside Copy and Reset there it shrank to "http…". */}
            <code className="bg-surface min-w-0 flex-1 basis-full truncate rounded px-2 py-1.5 text-xs sm:basis-0">{`${window.location.host}/join/${group.inviteCode}`}</code>
            <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(`${window.location.origin}/join/${group.inviteCode}`).then(() => toast.success("Link copied"), () => toast.error("Couldn’t copy the link"))}>
              <Copy /> Copy
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                if (!(await confirm({ title: "Reset the invite link?", description: "The old link stops working for anyone who still has it.", action: "Reset link" }))) return;
                regenerate({ groupId }).catch((e) => toast.error(errorMessage(e)));
              }}
            >
              <X /> Reset link
            </Button>
          </div>
        </Section>

        <Section title="Archive">
          <label className="flex items-center justify-between gap-3 p-4 text-sm">
            <span>
              <span className="font-medium">Archive this group</span>
              <span className="text-text-muted block text-xs">Takes it out of your lists; find it again under Archived. Only for you: everyone else still sees it, and its balances count as before.</span>
            </span>
            <Switch size="touch" checked={group.archived} onCheckedChange={(v) => setArchived({ groupId, archived: v }).catch((e) => toast.error(errorMessage(e)))} />
          </label>
        </Section>

        <Section title="Danger zone">
          <div className="flex items-center justify-between gap-3 p-4 text-sm">
            <span>
              <span className="font-medium">Delete this group</span>
              <span className="text-text-muted block text-xs">Its expenses stop counting toward balances. Anyone in it can restore it from Deleted items.</span>
            </span>
            <Button
              variant="destructive"
              size="sm"
              onClick={async () => {
                if (deleting.current || !(await confirm({ title: `Delete “${group.name}”?`, description: "Everyone in the group loses these balances until someone restores it from Deleted items.", action: "Delete group" }))) return;
                deleting.current = true;
                try {
                  await remove({ groupId });
                  navigate("/dashboard");
                } catch (e) {
                  deleting.current = false;
                  toast.error(errorMessage(e));
                }
              }}
            >
              Delete group
            </Button>
          </div>
        </Section>
      </div>
    </div>
  );
}
