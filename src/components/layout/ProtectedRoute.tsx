import type { ReactNode } from 'react';

export function ProtectedRoute({
  children,
}: {
  children: ReactNode;
  requireRole?: 'admin' | 'staff';
}) {
  return <>{children}</>;
}
