import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { supabase } from '../../lib/supabase';
import { describeAuthError } from './authErrors';
import { useAuth } from './authStore';
import { AuthScreen } from './AuthScreen';
import styles from './AuthScreen.module.css';

export function SignInPage() {
  const { notice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgot, setForgot] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Sign in · Becoming Juli';
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const { error } = forgot
      ? await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + import.meta.env.BASE_URL,
        })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setError(describeAuthError(error));
    else if (forgot) setSent(true);
    // After signing in, authStore hears about it and the app replaces this page.
  }

  function switchForm() {
    setForgot(!forgot);
    setSent(false);
    setError('');
  }

  return (
    <AuthScreen
      heading={forgot ? 'Choose a new password' : 'Welcome back'}
      intro={
        forgot
          ? 'We will email you a link. It opens in your browser, where you can set a new password.'
          : 'Build a life you love more than the screen you scroll.'
      }
    >
      <form className={styles.form} onSubmit={submit}>
        <Field
          label="Email"
          type="email"
          name="email"
          autoComplete="username"
          autoCapitalize="none"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {!forgot && (
          <Field
            label="Password"
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
        {notice && !error && !sent && (
          <p role="status" className={styles.notice}>
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        {sent && (
          <p role="status" className={styles.notice}>
            If that email has an account, a link is on its way. It can take a few minutes.
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {forgot ? (busy ? 'Sending' : 'Email me a link') : busy ? 'Signing in' : 'Sign in'}
        </Button>
        <Button variant="quiet" onClick={switchForm}>
          {forgot ? 'Back to sign in' : 'Forgot your password?'}
        </Button>
      </form>
    </AuthScreen>
  );
}
