import { useCallback, useMemo, useReducer } from 'react';
import { clearSession, loadSession, saveSession } from '../session';
import { AuthContext } from './authContext';

const loggedOut = { token: null, user: null };

// The reducer: the one place that decides how the login state can change.
function authReducer(state, action) {
  switch (action.type) {
    case 'login':
      return { token: action.token, user: action.user };
    case 'logout':
      return loggedOut;
    default:
      return state;
  }
}

// Start from the saved login (if any), so a page refresh keeps the user logged in.
function initialState() {
  const saved = loadSession();
  return saved ? { token: saved.token, user: saved.user } : loggedOut;
}

export default function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(authReducer, undefined, initialState);

  const login = useCallback((session) => {
    saveSession(session);
    dispatch({ type: 'login', token: session.token, user: session.user });
  }, []);

  const logout = useCallback(() => {
    clearSession();
    dispatch({ type: 'logout' });
  }, []);

  const value = useMemo(() => ({ ...state, login, logout }), [state, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}