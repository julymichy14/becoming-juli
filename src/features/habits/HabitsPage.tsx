import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';

export function HabitsPage() {
  return (
    <Page name="Habits" heading="Habits that are entirely yours">
      <EmptyState plant="fern">
        <p>Nothing is chosen for you. You decide the name, the days, how long it takes and what it earns.</p>
        <p>Adding habits arrives in Phase 3.</p>
      </EmptyState>
    </Page>
  );
}
