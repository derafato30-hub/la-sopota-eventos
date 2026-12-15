import type { ReactNode } from 'react';
import type { PermissionCode } from '@/types/domain';
import { useAuth } from './AuthContext';

interface CanProps {
  permission: PermissionCode;
  fallback?: ReactNode;
  children: ReactNode;
}

export function Can({ permission, fallback = null, children }: CanProps) {
  const { hasPermission } = useAuth();
  if (!hasPermission(permission)) return <>{fallback}</>;
  return <>{children}</>;
}
