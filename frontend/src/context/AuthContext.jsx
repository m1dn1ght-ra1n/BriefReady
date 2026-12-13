import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkSession = useCallback(async () => {
    setLoading(true);
    try {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser?.user || currentUser || null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('briefready:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('briefready:unauthorized', handleUnauthorized);
  }, []);

  const login = async (username, password) => {
    const res = await authService.login(username, password);
    try {
      const me = await authService.getCurrentUser();
      const resolvedUser = me?.user || me || res?.user || { username };
      setUser(resolvedUser);
      return resolvedUser;
    } catch {
      const fallbackUser = res?.user || { username };
      setUser(fallbackUser);
      return fallbackUser;
    }
  };

  const register = async (payload) => {
    const res = await authService.register(payload);
    try {
      const me = await authService.getCurrentUser();
      const resolvedUser = me?.user || me || res || { username: payload.username };
      setUser(resolvedUser);
      return resolvedUser;
    } catch {
      const fallbackUser = res || { username: payload.username };
      setUser(fallbackUser);
      return fallbackUser;
    }
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        loading,
        login,
        register,
        logout,
        checkSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
