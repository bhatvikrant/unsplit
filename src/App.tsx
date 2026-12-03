import { createBrowserRouter, Navigate, ScrollRestoration } from "react-router";
import { AppShell } from "@/components/layout/AppShell";
import { RedirectIfAuthed, RequireAuth } from "@/components/layout/RequireAuth";
import { Login } from "@/pages/Auth";
import { Dashboard } from "@/pages/Dashboard";
import { ArchivedPage } from "@/pages/Archived";
import { AllExpenses, RecurringExpenses, TrashPage } from "@/pages/Expenses";
import { FriendPage } from "@/pages/Friend";
import { HandoffLanding } from "@/pages/Handoff";
import { Join } from "@/pages/Join";
import { Landing } from "@/pages/Landing";
import { AccountPage, ActivityPage, BackupSettings, ChartsPage, ExpenseDetail, GroupPage, GroupSettings, GroupTotals, NotificationSettings, PreferencesSettings, ProfileSettings, StyleSettings } from "@/pages/lazy";
import { NotFound, RouteError } from "@/pages/NotFound";
import { Privacy } from "@/pages/Privacy";

export const router = createBrowserRouter([
  // Outside the shell too, a page that throws shows the app's own error screen, not the router's bare default.
  { path: "/", element: <RedirectIfAuthed><Landing /></RedirectIfAuthed>, errorElement: <RouteError /> },
  { path: "/login", element: <RedirectIfAuthed><Login /></RedirectIfAuthed>, errorElement: <RouteError /> },
  { path: "/signup", element: <Navigate to="/login" replace /> },
  { path: "/privacy", element: <Privacy />, errorElement: <RouteError /> },
  { path: "/join/:code", element: <Join />, errorElement: <RouteError /> },
  // entries sent over by UnMoney, to become one expense (src/lib/handoff.ts)
  { path: "/expenses/new", element: <HandoffLanding />, errorElement: <RouteError /> },
  {
    element: (
      <RequireAuth>
        <AppShell />
        {/* Back to a long list lands where it was left; a new page starts at the top. */}
        <ScrollRestoration />
      </RequireAuth>
    ),
    errorElement: <RouteError />,
    children: [
      {
        // A page whose query throws (a stale link, no access) shows this inside the shell instead of react-router's bare error screen.
        errorElement: <RouteError />,
        children: [
          { path: "/dashboard", element: <Dashboard /> },
          { path: "/activity", element: <ActivityPage /> },
          { path: "/expenses", element: <AllExpenses /> },
          { path: "/expenses/recurring", element: <RecurringExpenses /> },
          { path: "/expenses/:id", element: <ExpenseDetail /> },
          { path: "/groups/:id", element: <GroupPage /> },
          { path: "/groups/:id/settings", element: <GroupSettings /> },
          { path: "/groups/:id/totals", element: <GroupTotals /> },
          { path: "/groups/:id/charts", element: <ChartsPage /> },
          { path: "/friends/:id", element: <FriendPage /> },
          { path: "/charts", element: <ChartsPage /> },
          { path: "/account", element: <AccountPage /> },
          { path: "/account/profile", element: <ProfileSettings /> },
          { path: "/account/preferences", element: <PreferencesSettings /> },
          { path: "/account/style", element: <StyleSettings /> },
          { path: "/account/notifications", element: <NotificationSettings /> },
          { path: "/account/backup", element: <BackupSettings /> },
          { path: "/trash", element: <TrashPage /> },
          { path: "/archived", element: <ArchivedPage /> },
          { path: "*", element: <NotFound /> },
        ],
      },
    ],
  },
]);
