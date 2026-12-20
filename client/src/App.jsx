import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import NewRequestPage from './pages/NewRequestPage';
import NotFoundPage from './pages/NotFoundPage';
import RegisterPage from './pages/RegisterPage';
import RequestDetailsPage from './pages/RequestDetailsPage';
import RequestsPage from './pages/RequestsPage';
import CategoriesPage from './pages/CategoriesPage';
import DashboardPage from './pages/DashboardPage';

// All the routes of the app in one place.
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* everything below needs a logged-in user */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/requests" element={<RequestsPage />} />
          <Route path="/requests/:id" element={<RequestDetailsPage />} />

          {/* only requesters may create requests */}
          <Route element={<ProtectedRoute roles={['REQUESTER']} />}>
            <Route path="/requests/new" element={<NewRequestPage />} />
          </Route>
                    {/* only dispatchers manage categories */}
          <Route element={<ProtectedRoute roles={['DISPATCHER']} />}>
            <Route path="/categories" element={<CategoriesPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/requests" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}