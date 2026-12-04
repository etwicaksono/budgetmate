'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function HomeAuthRedirect({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, loading, router]);

  if (isAuthenticated) {
    return (
      <div role="status" lang="id" className="grid min-h-screen place-items-center text-slate-700">
        Membuka dashboard…
      </div>
    );
  }

  return children;
}
