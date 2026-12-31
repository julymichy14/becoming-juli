import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';
import { RowLink } from '../../components/RowLink';
import { formatDay } from '../../lib/dates';
import { useToday } from '../../lib/useToday';

export function TodayPage() {
  const today = useToday();
  return (
    <Page name="Today" bar={formatDay(today)} heading="A clear page for today">
      <EmptyState plant="olive">
        <p>The habits you schedule will appear here, each with its own plant.</p>
        <p>Finish one and its plant fills with color.</p>
      </EmptyState>
      <RowLink to="/journal" title="Journal" detail="A few lines about your day, only if you want to." />
    </Page>
  );
}
