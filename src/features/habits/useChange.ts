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
    case 'habit_waits':
      return 'This habit waits for another one. Today shows which.';
    case 'plan_needed':
      return 'Write at least one priority in My day first.';
    case 'too_many_priorities':
      return 'Ten is a lot for one day. Remove one first.';
    case 'hold_first':
      return 'One of your habits holds this until it is done. Today shows which.';
    case 'hold_circle':
      return 'Two habits cannot wait for each other. Choose which one comes first.';
    case 'note_changed':
      return 'This sheet was changed on another device. Copy your words, then open the page again.';
    case 'color_first':
      return 'Color the day first, in My Year in Color.';
    case 'church_time':
      return 'It is church time until 18:00. Your minutes wait for you.';
    case 'church_late':
      return 'It is past 18:00, so church time is over for today.';
    case 'church_firm':
      return 'The 5 minutes to undo it have passed. It goes on until 18:00.';
    case 'color_early':
      return 'That day gets its color at 21:00.';
    case 'grateful_needed':
      return 'Write one thing you are grateful for. If you see no place for it, close Becoming You and open it again.';
    case 'color_range':
      return 'That day is before you began, so it stays empty.';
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
    case 'app_needed':
      return 'Choose at least one app. If you see no apps to choose, close Becoming You and open it again.';
    case 'break_past':
      return 'That day has passed. Choose today or later.';
    case 'break_dates':
      return 'The last day comes before the first one.';
    case 'break_overlap':
      return 'You already planned a break then. Remove it first.';
    case 'entry_changed':
      return 'This entry was changed on another device. Copy your words, then open it again.';
    case 'journal_closed':
      return 'Your journal has closed. Go back to it and use your key.';
    case 'key_format':
      return 'Use 4 to 8 numbers.';
    case 'entry_gone':
      return 'This entry was deleted on another device. Copy your words if you want to keep them.';
    case 'not_found':
      return 'That habit has changed or is gone, so nothing was saved.';
    default:
      return 'That was not saved. Check your connection and try again.';
  }
}
