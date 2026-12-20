import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="auth-page">
      <h1>Page not found</h1>
      <p><Link to="/requests">Go to requests</Link></p>
    </div>
  );
}