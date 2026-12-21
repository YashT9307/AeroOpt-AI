
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import api, {
  setAccessToken,
  refreshSession,
} from '../service/api';

export type UserRole =
  | 'system_admin'
  | 'organization_admin'
  | 'data_manager'
  | 'analyst'
  | 'viewer'
  | 'auditor';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organizationId?: string;
  organizationName?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (updatedUser: AuthUser) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

export function AuthProvider({
  children
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const response = await api.post('/auth/login', {
          email,
          password
        });

        const data = response.data.data;

        if (!data?.accessToken || !data?.user) {
          throw new Error(
            'Invalid login response from server.'
          );
        }

        setAccessToken(data.accessToken);
        setUser(data.user as AuthUser);
      } catch (error: any) {
        console.error('LOGIN ERROR:', error);
        throw error;
      }
    },
    []
  );

  const updateUser = useCallback(
    (updatedUser: AuthUser) => {
      setUser(updatedUser);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      console.error('LOGOUT ERROR:', error);
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const response = await refreshSession();

        if (!active) return;

        const data = response.data.data;

        if (!data?.accessToken || !data?.user) {
          throw new Error(
            'Invalid session response from server.'
          );
        }

        setAccessToken(data.accessToken);
        setUser(data.user as AuthUser);
      } catch (error) {
        console.error('SESSION RESTORE ERROR:', error);

        if (active) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        updateUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      'useAuth must be used inside AuthProvider'
    );
  }

  return context;
}
