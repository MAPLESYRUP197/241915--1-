import { useCallback } from 'react';
import { api } from '../api';
import { useAuth } from '../context/authContext';

// Like api(), but it adds the token for us and logs the user out when the token has expired (401).
export function useApi() {
  const { token, logout } = useAuth();

  return useCallback(
    async (path, options = {}) => {
      try {
        return await api(path, { ...options, token });
      } catch (error) {
        if (error.status === 401) logout();
        throw error;
      }
    },
    [token, logout],
  );
}