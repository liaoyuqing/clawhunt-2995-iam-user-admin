import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { iamApi } from '../api/client';

export interface PermissionContextValue {
  loading: boolean;
  permissions: string[];
  error: string | null;
  has: (code: string) => boolean;
}

const EMPTY: PermissionContextValue = {
  loading: true,
  permissions: [],
  error: null,
  has: () => false,
};

export const PermissionContext = createContext<PermissionContextValue>(EMPTY);

export function PermissionProvider({ children }: { children: ReactNode }) {
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    iamApi
      .getPermissions()
      .then((response) => {
        if (cancelled) return;
        setPermissions(response.permissions);
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setError(cause instanceof Error ? cause.message : '权限读取失败');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<PermissionContextValue>(() => {
    return {
      loading,
      permissions,
      error,
      has: (code: string) => permissions.includes(code),
    };
  }, [loading, permissions, error]);

  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>;
}

export function usePermissions(): PermissionContextValue {
  return useContext(PermissionContext);
}

