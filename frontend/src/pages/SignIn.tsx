import { useState, type SyntheticEvent } from 'react';

import { SignInError, signIn } from '../auth/session';
import { Button } from '../components/Button';
import { Field, inputClass } from '../components/Field';
import { Logo } from '../components/Logo';
import styles from './SignIn.module.css';

export const CREDENTIALS_MESSAGE = "That email and password don't match. Check them and try again.";
export const UNREACHABLE_MESSAGE =
  "Can't reach the sign-in service. Check your internet connection and try again.";

interface Errors {
  email?: string;
  password?: string;
}

function checkFields(email: string, password: string): Errors {
  const errors: Errors = {};
  if (email === '') errors.email = 'Enter your email';
  if (password === '') errors.password = 'Enter your password';
  return errors;
}

export function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  async function onSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = checkFields(email.trim(), password);
    setErrors(found);
    setFailure(null);
    if (found.email || found.password) return;

    setSigningIn(true);
    try {
      await signIn(email.trim(), password);
      // The screen is replaced as soon as the session exists.
    } catch (error) {
      const wrong = error instanceof SignInError && error.kind === 'credentials';
      setFailure(wrong ? CREDENTIALS_MESSAGE : UNREACHABLE_MESSAGE);
      setSigningIn(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.panel}>
        <Logo />
        <p className={styles.tagline}>Every customer, every deal.</p>
        <h1 className={styles.title}>Sign in</h1>
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <Field label="Email" htmlFor="sign-in-email" error={errors.email}>
            <input
              id="sign-in-email"
              className={inputClass}
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? 'sign-in-email-error' : undefined}
            />
          </Field>
          <Field label="Password" htmlFor="sign-in-password" error={errors.password}>
            <input
              id="sign-in-password"
              className={inputClass}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? 'sign-in-password-error' : undefined}
            />
          </Field>
          {failure && (
            <p className={styles.failure} role="alert">
              {failure}
            </p>
          )}
          <Button type="submit" variant="primary" className={styles.submit} disabled={signingIn}>
            {signingIn ? 'Signing in' : 'Sign in'}
          </Button>
        </form>
        <p className={`secondary ${styles.note}`}>
          No account? Ask whoever runs Accountable to add you.
        </p>
      </div>
    </main>
  );
}
