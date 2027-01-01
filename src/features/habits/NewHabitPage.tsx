import { Page } from '../../components/Page';
import { HabitForm } from './HabitForm';

export function NewHabitPage() {
  return (
    <Page name="New habit" heading="Plant a new habit" note="any flower, for any habit" flower="wildflowers">
      <HabitForm />
    </Page>
  );
}
