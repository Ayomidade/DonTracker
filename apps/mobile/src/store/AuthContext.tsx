import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { getMe, type AuthUser } from '../services/authApi';
import { ApiError, setUnauthorizedHandler } from '../services/api';
import { clearLocationTrackingPolicy, stopBackgroundLocation } from '../services/backgroundLocation';

type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  signIn: (token: string, user: AuthUser) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void stopBackgroundLocation();
      void clearLocationTrackingPolicy();
      void SecureStore.deleteItemAsync('donreach_token');
      setToken(null);
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    void (async () => {
      let stored: string | null = null;
      try {
        stored = await SecureStore.getItemAsync('donreach_token');
        if (stored) {
          const response = await getMe(stored);
          if (response.data?.user) {
            setToken(stored);
            setUser(response.data.user);
          } else {
            await SecureStore.deleteItemAsync('donreach_token');
          }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        if (error instanceof ApiError && error.status === 401 || /invalid|expired|authentication|user not found/i.test(message)) {
          await SecureStore.deleteItemAsync('donreach_token');
          setToken(null);
        } else if (stored) {
          setToken(stored);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function signIn(nextToken: string, nextUser: AuthUser) {
    await SecureStore.setItemAsync('donreach_token', nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }

  async function signOut() {
    await stopBackgroundLocation();
    await clearLocationTrackingPolicy();
    await SecureStore.deleteItemAsync('donreach_token');
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ token, user, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
