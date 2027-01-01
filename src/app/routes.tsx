import { Navigate, type RouteObject } from 'react-router';
import { RequireAccount } from '../features/auth/RequireAccount';
import { ChurchPage } from '../features/church/ChurchPage';
import { ColorPage } from '../features/color/ColorPage';
import { DayPage } from '../features/day/DayPage';
import { EveningPage } from '../features/day/EveningPage';
import { FocusPage } from '../features/focus/FocusPage';
import { AppsPage } from '../features/gate/AppsPage';
import { BreaksPage } from '../features/breaks/BreaksPage';
import { ConnectPage } from '../features/gate/ConnectPage';
import { GatePage } from '../features/gate/GatePage';
import { GrowthPage } from '../features/growth/GrowthPage';
import { HabitStoryPage } from '../features/growth/HabitStoryPage';
import { LetterPage } from '../features/growth/LetterPage';
import { MilestonesPage } from '../features/growth/MilestonesPage';
import { MonthPage } from '../features/growth/MonthPage';
import { StatisticsPage } from '../features/growth/StatisticsPage';
import { YearPage } from '../features/growth/YearPage';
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
      { path: '/growth/milestones', element: <MilestonesPage /> },
      { path: '/growth/month/:month', element: <MonthPage /> },
      { path: '/growth/year/:year', element: <YearPage /> },
      { path: '/growth/year/:year/statistics', element: <StatisticsPage /> },
      { path: '/growth/habit/:id', element: <HabitStoryPage /> },
      { path: '/growth/:week', element: <LetterPage /> },
      {
        element: <JournalLock />,
        children: [
          { path: '/journal', element: <JournalPage /> },
          { path: '/journal/key', element: <KeyPage /> },
          { path: '/journal/:id', element: <EntryPage /> },
        ],
      },
      { path: '/day', element: <DayPage /> },
      { path: '/day/evening', element: <EveningPage /> },
      { path: '/color', element: <ColorPage /> },
      { path: '/breaks', element: <BreaksPage /> },
      { path: '/church', element: <ChurchPage /> },
      { path: '/apps', element: <AppsPage /> },
      { path: '/connect', element: <ConnectPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
