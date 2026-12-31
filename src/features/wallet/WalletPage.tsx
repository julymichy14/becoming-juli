import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';

export function WalletPage() {
  return (
    <Page name="Wallet" heading="Minutes you earn, then choose to spend">
      <EmptyState plant="cosmos">
        <p>Finished habits add minutes. You set some aside when you want to open social media.</p>
        <p>The wallet arrives in Phase 5. It counts minutes you set aside, not your real screen time.</p>
      </EmptyState>
    </Page>
  );
}
