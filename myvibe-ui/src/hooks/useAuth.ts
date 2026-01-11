'use client';

import { useSession, signOut as nextAuthSignOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

interface User {
  id: string;
  email: string;
  name?: string;
  licenseKey?: string;
  licenseType?: string;
  maxProjects?: number;
}

interface UseAuthReturn {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signOut: () => Promise<void>;
}

export function useAuth(): UseAuthReturn {
  const { data: session, status } = useSession();
  const router = useRouter();

  const signOut = useCallback(async () => {
    await nextAuthSignOut({ redirect: false });
    router.push('/');
  }, [router]);

  return {
    user: session?.user
      ? {
          id: session.user.id,
          email: session.user.email || '',
          name: session.user.name || undefined,
          licenseKey: session.user.licenseKey,
          licenseType: session.user.licenseType,
          maxProjects: session.user.maxProjects,
        }
      : null,
    isAuthenticated: status === 'authenticated',
    isLoading: status === 'loading',
    signOut,
  };
}
