import { createContext, useContext, useEffect, useState } from 'react';
import api, { getToken, setToken } from '../api/client';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  useEffect(() => {
    window.addEventListener('auth:expired', logout);
    if (getToken()) {
      api
        .get('/auth/me')
        .then((res) => setUser(res.data.data))
        .catch(() => setUser(null))
        .finally(() => setLoading(false));
    }
    return () => window.removeEventListener('auth:expired', logout);
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setToken(data.data.token);
    setUser(data.data.user);
  };

  // UI convenience only; the backend enforces roles.
  const hasRole = (...roles) => user?.role === 'admin' || roles.includes(user?.role);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}
