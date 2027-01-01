import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/authStore';
import { pushKey, readPush } from './push';

/** Used by the layout too, so the device's address is saved again each time the app opens. */
export function usePush() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['push', user?.id],
    queryFn: readPush,
    enabled: Boolean(pushKey),
    networkMode: 'always', // the device knows the answer without a connection
  });
}
