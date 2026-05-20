import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('ttm_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('ttm_token');
    if (!token) {
      setLoading(false);
      return;
    }

    api.get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem('ttm_user', JSON.stringify(res.data.user));
      })
      .catch(() => {
        localStorage.removeItem('ttm_token');
        localStorage.removeItem('ttm_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    login: async (email, password) => {
      const res = await api.post('/auth/login', { email, password });
      localStorage.setItem('ttm_token', res.data.token);
      localStorage.setItem('ttm_user', JSON.stringify(res.data.user));
      setUser(res.data.user);
      return res.data;
    },
    signup: async (name, email, password) => {
      const res = await api.post('/auth/signup', { name, email, password });
      localStorage.setItem('ttm_token', res.data.token);
      localStorage.setItem('ttm_user', JSON.stringify(res.data.user));
      setUser(res.data.user);
      return res.data;
    },
    logout: () => {
      localStorage.removeItem('ttm_token');
      localStorage.removeItem('ttm_user');
      setUser(null);
    },
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
