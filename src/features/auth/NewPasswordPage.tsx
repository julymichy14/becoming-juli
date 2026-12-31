import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { supabase } from '../../lib/supabase';
import { describeAuthError } from './authErrors';
import { signOut } from './authStore';
import { AuthScreen } from './AuthScreen';
import styles from './AuthScreen.module.css';

/** Shown after opening a password reset link. */
export function NewPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'New password · Becoming Juli';
    // Where you land once the password is saved.
    void navigate('/today', { replace: true });
  }, [navigate]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(describeAuthError(error));
    // Once saved, authStore hears about it and the app replaces this page.
  }

  return (
    <AuthScreen
      heading="Set your new password"
      intro="If you use the installed app, sign in there with this password afterwards."
    >
      <form className={styles.form} onSubmit={submit}>
        <Field
          label="New password"
          hint="At least 12 characters. A few unrelated words work well."
          type="password"
          name="new-password"
          autoComplete="new-password"
          minLength={12}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving' : 'Save password'}
        </Button>
        <Button variant="quiet" onClick={() => void signOut()}>
          Keep my old password
        </Button>
      </form>
    </AuthScreen>
  );
}
