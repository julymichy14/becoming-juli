import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';

export function JournalPage() {
  return (
    <Page name="Journal" heading="A quiet place to write">
      <EmptyState plant="lavender">
        <p>The journal is always optional and never earns or costs minutes.</p>
        <p>Writing arrives in Phase 7, after sign-in is in place to keep entries private.</p>
      </EmptyState>
    </Page>
  );
}
