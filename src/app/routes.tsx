import { Navigate, type RouteObject } from 'react-router';
import { GatePage } from '../features/gate/GatePage';
import { GrowthPage } from '../features/growth/GrowthPage';
import { HabitsPage } from '../features/habits/HabitsPage';
import { JournalPage } from '../features/journal/JournalPage';
import { NotificationTestPage } from '../features/notification-test/NotificationTestPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { TodayPage } from '../features/today/TodayPage';
import { WalletPage } from '../features/wallet/WalletPage';
import { Layout } from './Layout';
import { NotFoundPage } from './NotFoundPage';

export const routes: RouteObject[] = [
  // Outside the layout: the gate is a full-screen pause with no tabs.
  { path: '/gate', element: <GatePage /> },
  {
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/today" replace /> },
      { path: '/today', element: <TodayPage /> },
      { path: '/habits', element: <HabitsPage /> },
      { path: '/wallet', element: <WalletPage /> },
      { path: '/growth', element: <GrowthPage /> },
      { path: '/journal', element: <JournalPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '/notification-test', element: <NotificationTestPage /> }, // temporary
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
