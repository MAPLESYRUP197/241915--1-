import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

// Any component can call useAuth() to read the login state and the login/logout functions.
export function useAuth() {
  return useContext(AuthContext);
}