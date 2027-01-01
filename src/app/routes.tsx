import { Navigate, type RouteObject } from 'react-router';
import { RequireAccount } from '../features/auth/RequireAccount';
import { FocusPage } from '../features/focus/FocusPage';
import { AppsPage } from '../features/gate/AppsPage';
import { BreaksPage } from '../features/breaks/BreaksPage';
import { ConnectPage } from '../features/gate/ConnectPage';
import { GatePage } from '../features/gate/GatePage';
import { GrowthPage } from '../features/growth/GrowthPage';
import { LetterPage } from '../features/growth/LetterPage';
import { EditHabitPage } from '../features/habits/EditHabitPage';
import { HabitsPage } from '../features/habits/HabitsPage';
import { NewHabitPage } from '../features/habits/NewHabitPage';
import { EntryPage } from '../features/journal/EntryPage';
import { JournalLock } from '../features/journal/JournalLock';
import { JournalPage } from '../features/journal/JournalPage';
import { KeyPage } from '../features/journal/KeyPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { TodayPage } from '../features/today/TodayPage';
import { WalletPage } from '../features/wallet/WalletPage';
import { Layout } from './Layout';
import { NotFoundPage } from './NotFoundPage';

export const routes: RouteObject[] = [
  // Outside the layout and open to everyone: the shortcut may open it where you are signed out.
  { path: '/gate', element: <GatePage /> },
  {
    element: (
      <RequireAccount>
        <Layout />
      </RequireAccount>
    ),
    children: [
      { index: true, element: <Navigate to="/today" replace /> },
      { path: '/today', element: <TodayPage /> },
      { path: '/habits', element: <HabitsPage /> },
      { path: '/habits/new', element: <NewHabitPage /> },
      { path: '/habits/:id', element: <EditHabitPage /> },
      { path: '/focus/:id/:day', element: <FocusPage /> },
      { path: '/wallet', element: <WalletPage /> },
      { path: '/growth', element: <GrowthPage /> },
      { path: '/growth/:week', element: <LetterPage /> },
      {
        element: <JournalLock />,
        children: [
          { path: '/journal', element: <JournalPage /> },
          { path: '/journal/key', element: <KeyPage /> },
          { path: '/journal/:id', element: <EntryPage /> },
        ],
      },
      { path: '/breaks', element: <BreaksPage /> },
      { path: '/apps', element: <AppsPage /> },
      { path: '/connect', element: <ConnectPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
