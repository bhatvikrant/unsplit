import { useAuthActions } from "@convex-dev/auth/react";
import { useConvex, useMutation, useOfflineStatus, useRequireOnline } from "@/lib/convex";
import {
  Archive,
  BarChart3,
  ChevronRight,
  CloudCheck,
  CloudOff,
  Coins,
  Download,
  ExternalLink,
  HardDriveDownload,
  LoaderCircle,
  LogOut,
  Mail,
  MonitorSmartphone,
  Palette,
  Repeat,
  Smartphone,
  Smile,
  Trash2,
  UserRound,
  Wallet,
} from "lucide-react";
import { lazy, Suspense, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import type { Style } from "@convex/schema";
import { UserAvatar } from "@/components/common/Avatars";
import { Field, PageHeader, RowSkeleton, Section } from "@/components/common/Misc";
import { AddToHomeScreenDialog } from "@/components/layout/InstallPrompt";
import { useLogOut } from "@/components/layout/UserMenu";
import { CurrencyPicker } from "@/components/dialogs/pickers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Picker, PickerItem } from "@/components/ui/picker";
import { Switch } from "@/components/ui/switch";
import { play, setSoundsEnabled, useSoundsEnabled } from "@/lib/sound";
import { downloadFile, errorMessage } from "@/lib/format";
import { UNMONEY_URL } from "@/lib/handoff";
import { AVATAR_EDGE, uploadImage } from "@/lib/image";
import { useMe } from "@/lib/hooks";
import { useInstall } from "@/lib/install";
import { ACCENTS, CORNERS, keysOf, PATTERNS, TINTS } from "@/lib/theme";
import { cn, isPlainEnter } from "@/lib/utils";
import { useConfirm } from "@/components/common/ConfirmDialog";

/** When this build was made (vite.config.ts), or "dev" on a dev server. */
const APP_VERSION = (import.meta.env.VITE_APP_VERSION as string | undefined) ?? "dev";

const BACK = { to: "/account", label: "More" };

/** Only the Profile page draws avatars to pick from, so the artwork loads when the dialog opens. */
const AvatarPickerDialog = lazy(() => import("@/components/dialogs/AvatarPickerDialog").then((m) => ({ default: m.AvatarPickerDialog })));

const TIME_ZONES: string[] = (() => {
  try {
    return (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
  } catch {
    return [];
  }
})();

/* ---------- menu building blocks ---------- */

/** A titled group of menu rows. */
function MenuSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section>
      {title ? <h2 className="text-text-muted px-4 pb-1.5 text-xs font-semibold tracking-wide uppercase">{title}</h2> : null}
      <div className="card divide-y overflow-hidden">{children}</div>
    </section>
  );
}

const rowClass = "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left";
const pressClass = "hover:bg-surface-2 active:bg-surface-2 outline-none transition-colors duration-100 focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset";

function RowBody({ icon, label, hint, value, right, tone }: { icon?: ReactNode; label: ReactNode; hint?: ReactNode; value?: ReactNode; right?: ReactNode; tone?: "danger" }) {
  return (
    <>
      {icon ? (
        <span className={cn("bg-surface-2 text-text flex size-8 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4", tone === "danger" && "text-negative")}>{icon}</span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className={cn("text-text block text-sm font-medium", tone === "danger" && "text-negative")}>{label}</span>
        {hint ? <span className="text-text-muted block text-xs">{hint}</span> : null}
      </span>
      {value !== undefined ? <span className="text-text-muted max-w-[45%] shrink-0 truncate text-sm">{value}</span> : null}
      {right}
    </>
  );
}

type RowProps = { icon?: ReactNode; label: ReactNode; hint?: ReactNode; value?: ReactNode; tone?: "danger" };

/** A row that opens another page. */
function LinkRow({ to, ...body }: RowProps & { to: string }) {
  return (
    <Link to={to} className={cn(rowClass, pressClass)}>
      <RowBody {...body} right={<ChevronRight className="text-text-faint size-4 shrink-0" />} />
    </Link>
  );
}

/** A row with its own control at the right (a button, a switch). */
function StaticRow({ right, ...body }: RowProps & { right?: ReactNode }) {
  return (
    <div className={rowClass}>
      <RowBody {...body} right={right} />
    </div>
  );
}

/** Where this device's copy stands against the server. */
function SyncLine() {
  const { offline, syncing, pending, lastError } = useOfflineStatus();
  const waiting = `${pending} change${pending === 1 ? "" : "s"} waiting to sync`;
  const [Icon, text, tone] = offline
    ? [CloudOff, pending ? `Offline · ${waiting}` : "Offline · changes save on this device", "text-text-muted"]
    : syncing || pending
      ? [LoaderCircle, pending ? waiting : "Syncing…", "text-text-muted"]
      : lastError
        ? [CloudOff, lastError, "text-negative"]
        : [CloudCheck, "Synced", "text-positive"];
  return (
    <span className={cn("mt-1 flex items-center gap-1.5 text-xs", tone)} aria-live="polite">
      <Icon className={cn("size-3.5 shrink-0", Icon === LoaderCircle && "animate-spin")} />
      <span className="min-w-0 truncate">{text}</span>
    </span>
  );
}

/** "Install app", under the name; gone once UnSplit is running as an installed app. Where the browser has no install dialog, the steps. */
function InstallRow() {
  const { installed, canPrompt, manual, install } = useInstall();
  const [help, setHelp] = useState(false);
  if (installed) return null;
  return (
    <>
      <StaticRow
        icon={<Smartphone />}
        label="Install app"
        hint="Opens full screen from your home screen and works offline"
        right={
          canPrompt ? (
            <Button size="sm" onClick={() => void install()}>
              Install
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setHelp(true)}>
              How?
            </Button>
          )
        }
      />
      <AddToHomeScreenDialog ios={manual} open={help} onOpenChange={setHelp} />
    </>
  );
}

/* ---------- the More page ---------- */

/**
 * The More tab: who you are, then a short menu of pages. Each setting lives on its own page so the
 * menu stays scannable on a phone. The order is the one UnMoney and UnFuel keep: who is signed in (with
 * sync and installing), this app's own pages, Preferences, Data, Account, then the version.
 */
export function AccountPage() {
  const me = useMe();
  const deleteAccount = useMutation(api.users.deleteAccount);
  const signOutEverywhere = useMutation(api.users.signOutEverywhere);
  const { signOut } = useAuthActions();
  const logOut = useLogOut();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const deleting = useRef(false);
  if (!me) return <RowSkeleton />;

  const prefs = Object.values(me.notifPrefs);
  const notifOn = prefs.filter(Boolean).length;

  return (
    <div className="max-w-2xl space-y-6 pb-6">
      <PageHeader title="More" className="mb-0" />

      <MenuSection>
        <Link to="/account/profile" className={cn("flex items-center gap-3 px-4 py-3", pressClass)}>
          <UserAvatar user={me} size="lg" />
          <span className="min-w-0 flex-1">
            <span className="text-text block truncate text-base font-semibold">{me.name}</span>
            {me.email ? <span className="text-text-muted block truncate text-sm">{me.email}</span> : null}
            <SyncLine />
          </span>
          <ChevronRight className="text-text-faint size-4 shrink-0" />
        </Link>
        <InstallRow />
      </MenuSection>

      <MenuSection title="Expenses">
        <LinkRow to="/expenses/recurring" icon={<Repeat />} label="Recurring expenses" hint="Rent, subscriptions, anything that repeats" />
        <LinkRow to="/charts" icon={<BarChart3 />} label="Spending charts" hint="Your share by month and category" />
        <LinkRow to="/trash" icon={<Trash2 />} label="Deleted items" hint="Restore expenses, groups and payments" />
        <LinkRow to="/archived" icon={<Archive />} label="Archived" hint="Groups and friends you took out of your lists" />
      </MenuSection>

      <MenuSection title="Preferences">
        <LinkRow to="/account/profile" icon={<UserRound />} label="Profile" hint="Name and photo" />
        <LinkRow to="/account/preferences" icon={<Coins />} label="Preferences" hint="Default currency, time zone" value={me.defaultCurrency} />
        <LinkRow to="/account/style" icon={<Palette />} label="Style" hint="Dark mode, accent colour, background, corners" />
        <LinkRow to="/account/notifications" icon={<Mail />} label="Email notifications" value={notifOn === 0 ? "Off" : notifOn === prefs.length ? "All on" : `${notifOn} of ${prefs.length} on`} />
      </MenuSection>

      <MenuSection title="Data">
        <LinkRow to="/account/backup" icon={<HardDriveDownload />} label="Backup & export" hint="Everything you’re part of, as a file" />
        <a href={UNMONEY_URL} target="_blank" rel="noreferrer" className={cn(rowClass, pressClass)}>
          <RowBody
            icon={<Wallet />}
            label="UnMoney"
            hint="Track your own spending, and send entries here to split"
            right={<ExternalLink className="text-text-faint size-4 shrink-0" />}
          />
        </a>
      </MenuSection>

      {/* a button on each row, not the row itself: these end a session or the account, so a stray tap on the list does nothing */}
      <MenuSection title="Account">
        <StaticRow
          icon={<LogOut />}
          label="Sign out"
          hint="Your expenses stay on the server"
          right={
            <Button variant="outline" size="sm" onClick={() => void logOut()}>
              Sign out
            </Button>
          }
        />
        <StaticRow
          icon={<MonitorSmartphone />}
          label="Sign out of all devices"
          hint="Every device, this one included, has to sign in again"
          right={
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                if (!(await confirm({ title: "Sign out of all devices?", description: "Every device signed in to UnSplit, including this one, has to sign in again.", action: "Sign out everywhere", destructive: false }))) return;
                try {
                  await signOutEverywhere();
                  await signOut();
                  navigate("/");
                } catch (e) {
                  toast.error(errorMessage(e));
                }
              }}
            >
              Sign out all
            </Button>
          }
        />
        <StaticRow
          icon={<Trash2 />}
          tone="danger"
          label="Delete account"
          hint="Settle up with everyone first. Shared expenses stay, without your name."
          right={
            <Button
              variant="destructive"
              size="sm"
              onClick={async () => {
                if (
                  deleting.current ||
                  !(await confirm({
                    title: "Delete your account?",
                    description: "This can’t be undone. Your name is removed from shared expenses, but the expenses stay so other people’s balances stay correct. You’ll be signed out and your login removed.",
                    action: "Delete account",
                    typed: "DELETE",
                  }))
                )
                  return;
                deleting.current = true;
                try {
                  await deleteAccount();
                  await signOut();
                  navigate("/");
                } catch (e) {
                  deleting.current = false;
                  toast.error(errorMessage(e));
                }
              }}
            >
              Delete
            </Button>
          }
        />
      </MenuSection>

      <footer className="text-text-muted space-y-1 px-4 text-xs">
        <p>UnSplit · works offline and syncs across your devices</p>
        <p>
          <Link to="/privacy" className="hover:text-text underline underline-offset-2">
            Privacy policy
          </Link>
        </p>
        <p className="tnum">Version {APP_VERSION}</p>
      </footer>
    </div>
  );
}

/* ---------- sub-pages ---------- */

export function ProfileSettings() {
  const me = useMe();
  const update = useMutation(api.users.update);
  const uploadUrl = useMutation(api.files.generateUploadUrl);
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [picking, setPicking] = useState(false);
  const loaded = useRef(false);
  useLayoutEffect(() => {
    if (me && !loaded.current) {
      loaded.current = true;
      setName(me.name);
    }
  }, [me]);
  if (!me) return <RowSkeleton />;
  const save = (patch: Parameters<typeof update>[0]) => update(patch).catch((e) => toast.error(errorMessage(e)));
  /** Uploads a photo, or a drawn avatar from the picker, and makes it the picture. Rejects with the message to show. */
  const setPhoto = async (f: File) => {
    setUploading(true);
    try {
      const { storageId } = await uploadImage(uploadUrl, f, AVATAR_EDGE);
      await update({ avatarId: storageId });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <PageHeader back={BACK} title="Profile" />
      <Section>
        <div className="space-y-4 p-4">
          <div className="flex items-center gap-4">
            <UserAvatar user={me} size="xl" />
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = ""; // so choosing the same photo again fires change
                  if (f) setPhoto(f).catch((err) => toast.error(errorMessage(err)));
                }}
              />
              <Button variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                {uploading ? "Uploading…" : "Change photo"}
              </Button>
              <Button variant="outline" size="sm" disabled={uploading} onClick={() => setPicking(true)}>
                <Smile /> Pick an avatar
              </Button>
              {me.avatarId ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    // Clearing the picture set here brings the Google photo back, or a generated face when sign-in gave none.
                    const ok = await confirm(
                      me.photo
                        ? { title: "Back to your Google photo?", description: "The picture you set here is removed.", action: "Use Google photo", destructive: false }
                        : { title: "Remove your photo?", description: "A generated avatar takes its place.", action: "Remove" }
                    );
                    if (ok) void save({ avatarId: null });
                  }}
                >
                  {me.photo ? "Use Google photo" : "Remove"}
                </Button>
              ) : null}
            </div>
          </div>
          {picking ? (
            <Suspense fallback={null}>
              <AvatarPickerDialog userId={me._id} onClose={() => setPicking(false)} onPick={setPhoto} />
            </Suspense>
          ) : null}
          <Field label="Name" htmlFor="name">
            <Input id="name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onBlur={() => { if (!name.trim()) setName(me.name); else if (name !== me.name) void save({ name }); }} onKeyDown={(e) => isPlainEnter(e) && e.currentTarget.blur()} />
          </Field>
          <Field label="Email" htmlFor="email" hint="Your email is how friends find you. It can’t be changed here yet.">
            <Input id="email" value={me.email ?? ""} readOnly className="bg-surface" />
          </Field>
        </div>
      </Section>
    </div>
  );
}

export function PreferencesSettings() {
  const me = useMe();
  const update = useMutation(api.users.update);
  if (!me) return <RowSkeleton />;
  const save = (patch: Parameters<typeof update>[0]) => update(patch).catch((e) => toast.error(errorMessage(e)));
  const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <div className="max-w-2xl">
      <PageHeader back={BACK} title="Preferences" />
      <Section>
        <div className="space-y-4 p-4">
          <Field label="Default currency" htmlFor="currency" hint="New expenses start in this currency, and totals are shown in it where possible.">
            <CurrencyPicker id="currency" value={me.defaultCurrency} onValueChange={(c) => save({ defaultCurrency: c })} />
          </Field>
          <Field label="Time zone" htmlFor="tz" hint={`Your browser reports ${browserTz}.`}>
            <Picker id="tz" value={me.timeZone ?? browserTz} onValueChange={(v) => save({ timeZone: v })} aria-label="Time zone" searchable searchPlaceholder="Search time zones" className="w-full max-w-xs">
              {(TIME_ZONES.length ? TIME_ZONES : [browserTz]).map((tz) => (
                <PickerItem key={tz} value={tz}>
                  {tz}
                </PickerItem>
              ))}
            </Picker>
          </Field>
        </div>
      </Section>
      <SoundsSetting />
    </div>
  );
}

const swatchFocus = "pressable outline-none focus-visible:ring-[3px] focus-visible:ring-ring";
// the chosen one gets a ring outside it, which shows on any colour
const swatchChosen = "ring-2 ring-text ring-offset-2 ring-offset-card";
// 28px as in UnMoney and UnFuel, so six sit beside the label on a phone; on a touch screen the hit area is 44px, centred on the dot
const swatchDot = "relative size-7 shrink-0 rounded-full coarse:after:absolute coarse:after:-inset-2";

/** A choice shown as what it looks like: its name (and the one chosen) on the left, the swatches on the right, under the name when the row is too narrow for both. */
function SwatchRow({ label, chosen, children }: { label: string; chosen?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5">
      <div>
        <div className="text-text text-sm font-medium">{label}</div>
        {chosen ? <div className="text-text-muted text-xs">{chosen}</div> : null}
      </div>
      <div role="radiogroup" aria-label={label} className="flex gap-2">
        {children}
      </div>
    </div>
  );
}

/**
 * The look, saved on the account (AppShell draws it, src/lib/theme.ts) so every device matches. The page is
 * laid out as UnMoney's and UnFuel's are: the mode and the accent, then a "Page" group, in the same order.
 */
export function StyleSettings() {
  const me = useMe();
  const update = useMutation(api.users.update);
  if (!me) return <RowSkeleton />;
  const s = me.style;
  const save = (patch: Partial<Style>) => update({ style: { ...s, ...patch } }).catch((e) => toast.error(errorMessage(e)));
  const swatch = (on: boolean) => cn(swatchDot, swatchFocus, on && swatchChosen);

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader back={BACK} title="Style" className="mb-0" />
      <MenuSection>
        <StaticRow
          label="Mode"
          right={
            <Picker id="mode" value={s.theme} onValueChange={(v) => save({ theme: v as Style["theme"] })} aria-label="Mode" className="w-32 shrink-0">
              <PickerItem value="system">System</PickerItem>
              <PickerItem value="light">Light</PickerItem>
              <PickerItem value="dark">Dark</PickerItem>
            </Picker>
          }
        />
        {/* with Light chosen there is no dark page for it to change */}
        {s.theme === "light" ? null : (
          <StaticRow label="True black" hint="A pure black page in dark mode" right={<Switch size="touch" aria-label="True black" checked={s.trueBlack} onCheckedChange={(v) => save({ trueBlack: v })} />} />
        )}
        <SwatchRow label="Accent colour">
          {/* each swatch in the strength its mode uses */}
          {keysOf(ACCENTS).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={s.accent === k} aria-label={ACCENTS[k].label} title={ACCENTS[k].label} onClick={() => save({ accent: k })} className={swatch(s.accent === k)} style={{ background: `light-dark(${ACCENTS[k].light}, ${ACCENTS[k].dark})` }} />
          ))}
        </SwatchRow>
        {/* UnMoney's "Income / expense colours", in this app's words: the two colours an amount can take, either way round */}
        <StaticRow
          label="Owed / owe colours"
          hint={(s.colorSet ?? "A") === "A" ? "Owed green, owe red" : "Owed red, owe green"}
          right={
            <Picker id="colorset" value={s.colorSet ?? "A"} onValueChange={(v) => save({ colorSet: v as "A" | "B" })} aria-label="Owed / owe colours" className="w-32 shrink-0">
              <PickerItem value="A">Set A</PickerItem>
              <PickerItem value="B">Set B</PickerItem>
            </Picker>
          }
        />
      </MenuSection>

      <MenuSection title="Page">
        <SwatchRow label="Background" chosen={TINTS[s.tint].label}>
          {/* the tint itself is too faint to tell apart at this size, so each swatch shows its hue stronger */}
          {keysOf(TINTS).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={s.tint === k} aria-label={TINTS[k].label} title={TINTS[k].label} onClick={() => save({ tint: k })} className={cn(swatch(s.tint === k), "border")} style={{ background: TINTS[k].hue === undefined ? "var(--surface-2)" : `oklch(0.8 0.07 ${TINTS[k].hue})` }} />
          ))}
        </SwatchRow>
        <div className="px-4 py-3">
          <div className="text-text text-sm font-medium">Pattern</div>
          <div className="text-text-muted text-xs">{PATTERNS[s.pattern] + (s.pattern === "glow" ? ", in the accent colour" : "")}</div>
          <div role="radiogroup" aria-label="Pattern" className="mt-2.5 grid grid-cols-5 gap-2">
            {keysOf(PATTERNS).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={s.pattern === k} aria-label={PATTERNS[k]} title={PATTERNS[k]} onClick={() => save({ pattern: k })} data-pattern={k} className={cn("page-pattern bg-background h-12 rounded-md border", swatchFocus, s.pattern === k && swatchChosen)} />
            ))}
          </div>
        </div>
        <StaticRow
          label="Corners"
          right={
            <Picker id="corners" value={s.corners} onValueChange={(v) => save({ corners: v as Style["corners"] })} aria-label="Corners" className="w-32 shrink-0">
              {keysOf(CORNERS).map((k) => (
                <PickerItem key={k} value={k}>
                  {CORNERS[k]}
                </PickerItem>
              ))}
            </Picker>
          }
        />
      </MenuSection>
    </div>
  );
}

/** Kept on this device rather than the account: whether a phone should make noise is the phone's call. */
function SoundsSetting() {
  const on = useSoundsEnabled();
  return (
    <Section className="mt-4">
      <label className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
        <span>
          <span className="font-medium">Sounds</span>
          <span className="text-text-muted block text-xs">Quiet sounds when you settle up, split, open a menu or delete. Only on this device.</span>
        </span>
        <Switch
          size="touch"
          checked={on}
          onCheckedChange={(v) => {
            setSoundsEnabled(v);
            if (v) play("ding");
          }}
        />
      </label>
    </Section>
  );
}

export function BackupSettings() {
  const convex = useConvex();
  const requireOnline = useRequireOnline();
  const [busy, setBusy] = useState(false);
  return (
    <div className="max-w-2xl space-y-4">
      <PageHeader back={BACK} title="Backup & export" />
      <Section>
        <StaticRow
          icon={<Download />}
          label="JSON backup"
          hint="Your profile, groups, friends and every expense and payment you’re part of. Needs a connection."
          right={
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  requireOnline();
                  const data = await convex.query(api.exports.json, {});
                  downloadFile(`unsplit-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), "application/json");
                } catch (e) {
                  toast.error(errorMessage(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Preparing…" : "Download"}
            </Button>
          }
        />
      </Section>
      <p className="text-text-muted px-1 text-xs">For a spreadsheet, open a group or a friend and choose Export as spreadsheet there: one row per expense, one column per person.</p>
    </div>
  );
}

const PREFS: { key: keyof NonNullable<ReturnType<typeof useMe>>["notifPrefs"]; label: string; hint: string }[] = [
  { key: "expenseAdded", label: "An expense is added", hint: "Someone adds an expense you’re part of." },
  { key: "expenseUpdated", label: "An expense is edited or deleted", hint: "Something you’re part of changes." },
  { key: "commentAdded", label: "Someone comments", hint: "On an expense you’re part of." },
  { key: "paymentRecorded", label: "A payment is recorded", hint: "Someone records paying you, or being paid by you." },
  { key: "addedToGroup", label: "You’re added to a group", hint: "Or a group you’re in is deleted." },
  { key: "friendAdded", label: "Someone adds you as a friend", hint: "" },
  { key: "reminders", label: "Reminders", hint: "The day before a recurring expense posts, when its reminder is on." },
  { key: "monthlySummary", label: "Monthly summary", hint: "A recap of what you spent and what’s outstanding." },
];

export function NotificationSettings() {
  const me = useMe();
  const update = useMutation(api.users.update);
  if (!me) return <RowSkeleton />;
  const prefs = me.notifPrefs;
  return (
    <div className="max-w-2xl">
      <PageHeader back={BACK} title="Email notifications" subtitle="Emails only go out when the deployment has an email provider configured." />
      <Section>
        <ul className="divide-y">
          {PREFS.map((p) => (
            <li key={p.key}>
              <label className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span>
                  <span className="font-medium">{p.label}</span>
                  {p.hint ? <span className="text-text-muted block text-xs">{p.hint}</span> : null}
                </span>
                <Switch size="touch" checked={prefs[p.key]} onCheckedChange={(v) => update({ notifPrefs: { ...prefs, [p.key]: v } }).catch((e) => toast.error(errorMessage(e)))} />
              </label>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
