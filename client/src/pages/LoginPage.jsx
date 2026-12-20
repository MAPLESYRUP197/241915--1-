import { Link, Navigate, useLocation } from 'react-router-dom';
import LoginForm from '../components/LoginForm';
import { useAuth } from '../context/authContext';

export default function LoginPage() {
  const { user, login } = useAuth();
  const location = useLocation();

  // Already logged in (or just logged in): go where the user wanted, or to the list.
  if (user) {
    return <Navigate to={location.state?.from?.pathname || '/requests'} replace />;
  }

  return (
    <div className="auth-page">
      <h1>FixFlow</h1>
      {location.state?.notice && <p className="success">{location.state.notice}</p>}
      <LoginForm onLoggedIn={login} />
      <p>No account? <Link to="/register">Register</Link></p>
    </div>
  );
}