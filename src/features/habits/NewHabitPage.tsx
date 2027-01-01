import { useSearchParams } from 'react-router';
import { Page } from '../../components/Page';
import { HabitForm } from './HabitForm';
import { starts } from './starts';

export function NewHabitPage() {
  const [params] = useSearchParams();
  const start = starts.find(({ key }) => key === params.get('start'));
  return (
    <Page name="New habit" heading="Plant a new habit" note="any flower, for any habit" flower="wildflowers">
      <HabitForm start={start?.values} />
    </Page>
  );
}
