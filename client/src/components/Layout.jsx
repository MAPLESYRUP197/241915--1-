import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/authContext';

// The frame around every logged-in page: top bar + the page itself (Outlet).
export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      <header className="topbar">
        <nav>
          <strong>FixFlow</strong>
            <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/requests" end>Requests</NavLink>
          {user.role === 'REQUESTER' && <NavLink to="/requests/new">New request</NavLink>}
           {user.role === 'DISPATCHER' && <NavLink to="/categories">Categories</NavLink>}
        </nav>
        <div>
          <span>{user.fullName} ({user.role})</span>
          <button onClick={handleLogout}>Log out</button>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}