import { Link } from 'react-router';
import { Page } from '../components/Page';

export function NotFoundPage() {
  return (
    <Page name="Not found" heading="Nothing grows on this page" flower="fern">
      <p style={{ marginTop: 16 }}>
        The link may be old or mistyped. <Link to="/today">Go to Today</Link>
      </p>
    </Page>
  );
}
