import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/authApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('sprintdesk_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('sprintdesk_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('sprintdesk_token')));

  const clearSession = useCallback(() => {
    localStorage.removeItem('sprintdesk_token');
    localStorage.removeItem('sprintdesk_user');
    setToken(null);
    setUser(null);
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem('sprintdesk_token', nextToken);
    localStorage.setItem('sprintdesk_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('sprintdesk:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('sprintdesk:unauthorized', handleUnauthorized);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    const verifySession = async () => {
      if (!token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const res = await authApi.getMe();
        if (active && res?.data?.user) {
          setUser(res.data.user);
          localStorage.setItem('sprintdesk_user', JSON.stringify(res.data.user));
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    verifySession();
    return () => {
      active = false;
    };
  }, [token, clearSession]);

  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    persistSession(res.data.token, res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    persistSession(res.data.token, res.data.user);
    return res.data.user;
  };

  const updateUserSession = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('sprintdesk_user', JSON.stringify(updatedUser));
  };

  const logout = () => {
    clearSession();
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(user && token),
    login,
    register,
    logout,
    updateUserSession,
    isAdmin: user?.role === 'Admin',
    isManagerOrAdmin: user?.role === 'Admin' || user?.role === 'Project Manager',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
