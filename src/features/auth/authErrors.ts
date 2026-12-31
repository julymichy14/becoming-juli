import { isAuthRetryableFetchError, type AuthError } from '@supabase/supabase-js';

/** Turns a sign-in service error into a sentence that says what to do next. */
export function describeAuthError(error: AuthError) {
  if (isAuthRetryableFetchError(error))
    return 'Becoming Juli could not be reached. Check your connection and try again.';
  switch (error.code) {
    case 'invalid_credentials':
      return 'That email and password do not match. Check both and try again.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many tries. Wait a while, then try again.';
    case 'weak_password':
      return 'Use at least 12 characters.';
    case 'same_password':
      return 'That is already your password. Choose a different one.';
    default:
      return 'Something went wrong. Try again in a moment.';
  }
}
