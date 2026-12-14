import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';
import { auth, signOut } from '../firebase';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCurrentUser = async () => {
      if (token) {
        try {
          const res = await api.get('/auth/me');
          setUser(res.data.user);
          localStorage.setItem('user', JSON.stringify(res.data.user));
        } catch (err) {
          console.error('Failed to authenticate token', err);
          logout();
        }
      }
      setLoading(false);
    };
    fetchCurrentUser();
  }, [token]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token, user } = res.data;
    setToken(token);
    setUser(user);
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    return user;
  };

  const loginWithOtp = async (email, otp) => {
    const res = await api.post('/auth/login-otp/verify', { email, otp });
    const { token, user } = res.data;
    setToken(token);
    setUser(user);
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    return user;
  };

  const register = async (userData) => {
    const res = await api.post('/auth/register', userData);
    if (res.data?.token && res.data?.user) {
      const { token, user } = res.data;
      setToken(token);
      setUser(user);
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
    }
    return res.data;
  };

  const firebaseAuth = async (payload) => {
    const res = await api.post('/auth/firebase', payload);
    if (res.data?.token && res.data?.user) {
      const { token, user } = res.data;
      setToken(token);
      setUser(user);
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
    }
    return res.data;
  };

  const verifyOtp = async (email, otp, purpose = 'register') => {
    const res = await api.post('/auth/verify-otp', { email, otp, purpose });
    return res.data;
  };

  const resendOtp = async (email, purpose = 'register') => {
    const res = await api.post('/auth/resend-otp', { email, purpose });
    return res.data;
  };

  const logout = () => {
    signOut(auth).catch(() => {});
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  const updateUserProfile = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider value={{ user, token, role: user?.role, loading, login, loginWithOtp, register, firebaseAuth, verifyOtp, resendOtp, logout, updateUserProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
