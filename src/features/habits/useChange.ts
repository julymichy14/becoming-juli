import { useMutation, useQueryClient } from '@tanstack/react-query';

/** Every change asks the database to do it, then loads the result again. */
export function useChange<Input>(change: (input: Input) => PromiseLike<{ error: { message: string } | null }>) {
  const queryClient = useQueryClient();
  const reload = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['habits'] }),
      queryClient.invalidateQueries({ queryKey: ['today'] }),
    ]);
  return useMutation({
    mutationFn: async (input: Input) => {
      const { error } = await change(input);
      if (error) throw new Error(error.message); // Supabase returns a plain object, not an Error
    },
    onSuccess: reload,
    // The screen may be out of date, which could be why it failed. Do not wait for it,
    // so the message appears at once even when the connection is bad.
    onError: () => void reload(),
  });
}

/** The database names its own errors; anything else is most likely the connection. */
export function describeChangeError(error: unknown) {
  switch (error instanceof Error && error.message) {
    case 'new_day':
      return 'A new day has begun, so that was not saved. Here is today.';
    case 'timer_needed':
      return 'This habit now uses a focus timer. Start it to finish.';
    case 'reflection_needed':
      return 'Write a few words first.';
    case 'other_timer':
      return 'Another timer is going. Finish or stop it first.';
    case 'minutes_spent':
      return 'The minutes it earned are already spent, so it stays done.';
    case 'other_session':
      return 'Another session is going. End it first.';
    case 'session_over':
      return 'An earlier try did start, and that session is over. Press Start for a new one.';
    case 'habits_first':
      return 'Finish today’s required habits first.';
    case 'not_enough_minutes':
      return 'Your wallet has fewer minutes than that now.';
    case 'over_limit':
      return 'That is more than your daily limit allows.';
    case 'habit_needed':
      return 'Choose at least one habit.';
    case 'too_many_devices':
      return 'You have ten connections. Remove one first.';
    case 'not_found':
      return 'That habit has changed or is gone, so nothing was saved.';
    default:
      return 'That was not saved. Check your connection and try again.';
  }
}
