import { useState } from 'react';
import LoginForm from './components/LoginForm';
import RegisterForm from './components/RegisterForm';
import { clearSession, loadSession, saveSession } from './session';

export default function App() {
  const [session, setSession] = useState(loadSession); // reads the saved login once, at start
  const [view, setView] = useState('login');
  const [notice, setNotice] = useState('');

  const handleLoggedIn = (newSession) => {
    saveSession(newSession);
    setSession(newSession);
  };

  const handleLogout = () => {
    clearSession();
    setSession(null);
    setView('login');
  };

  const handleRegistered = () => {
    setNotice('Account created. Please log in.');
    setView('login');
  };

  const switchView = (next) => {
    setNotice('');
    setView(next);
  };

  if (session) {
    return (
      <div style={{ padding: 24 }}>
        <h1>FixFlow</h1>
        <p>Welcome, {session.user.fullName} ({session.user.role})</p>
        <button onClick={handleLogout}>Log out</button>
      </div>
    );
  }

  return (
    <div style={{ padding: 24, maxWidth: 400 }}>
      <h1>FixFlow</h1>
      {notice && <p style={{ color: 'green' }}>{notice}</p>}
      {view === 'login' ? (
        <>
          <LoginForm onLoggedIn={handleLoggedIn} />
          <p>No account? <button onClick={() => switchView('register')}>Register</button></p>
        </>
      ) : (
        <>
          <RegisterForm onRegistered={handleRegistered} />
          <p>Already registered? <button onClick={() => switchView('login')}>Log in</button></p>
        </>
      )}
    </div>
  );
}