import type { ReactNode } from 'react';
import { useAuth } from './authStore';
import { NewPasswordPage } from './NewPasswordPage';
import { SignInPage } from './SignInPage';

/**
 * Shows its children only when someone is signed in. The address stays the same,
 * so after signing in you land on the page you asked for.
 */
export function RequireAccount({ children }: { children: ReactNode }) {
  const { user, recovering } = useAuth();
  if (recovering) return <NewPasswordPage />;
  if (!user) return <SignInPage />;
  return children;
}
