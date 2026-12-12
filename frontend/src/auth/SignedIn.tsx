import type { ReactNode } from 'react';

import { SignIn } from '../pages/SignIn';
import { useSession } from './session';

/** The sign-in screen while signed out, and the app once signed in, at the same address. */
export function SignedIn({ children }: { children: ReactNode }) {
  const session = useSession();
  return session ? children : <SignIn />;
}
