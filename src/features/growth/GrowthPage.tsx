import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';
import { RowLink } from '../../components/RowLink';

export function GrowthPage() {
  return (
    <Page name="Growth" heading="Look back without keeping score" note="your herbarium begins here" flower="sunflower">
      <EmptyState plant="lavender">
        <p>Your history will gather here once you have a few days of habits.</p>
        <p>Rest days and vacations never count against you.</p>
      </EmptyState>
      <RowLink to="/journal" title="Journal" detail="Read or write reflections." />
    </Page>
  );
}
