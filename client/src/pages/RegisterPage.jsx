import { Link, Navigate, useNavigate } from 'react-router-dom';
import RegisterForm from '../components/RegisterForm';
import { useAuth } from '../context/authContext';

export default function RegisterPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  if (user) {
    return <Navigate to="/requests" replace />;
  }

  const handleRegistered = () => {
    navigate('/login', { state: { notice: 'Account created. Please log in.' } });
  };

  return (
    <div className="auth-page">
      <h1>FixFlow</h1>
      <RegisterForm onRegistered={handleRegistered} />
      <p>Already registered? <Link to="/login">Log in</Link></p>
    </div>
  );
}