import { QueryClient } from '@tanstack/react-query';

/** Holds a copy of what the server sent, so screens do not ask for the same thing twice. */
export const queryClient = new QueryClient({
  defaultOptions: {
    // Without a connection, saving fails at once with a message. The default would
    // wait silently, and lose the change if the app closed first.
    mutations: { networkMode: 'always' },
  },
});
