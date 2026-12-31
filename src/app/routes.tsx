import { Navigate, type RouteObject } from 'react-router';
import { RequireAccount } from '../features/auth/RequireAccount';
import { GatePage } from '../features/gate/GatePage';
import { GrowthPage } from '../features/growth/GrowthPage';
import { HabitsPage } from '../features/habits/HabitsPage';
import { JournalPage } from '../features/journal/JournalPage';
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
      { path: '/wallet', element: <WalletPage /> },
      { path: '/growth', element: <GrowthPage /> },
      { path: '/journal', element: <JournalPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
