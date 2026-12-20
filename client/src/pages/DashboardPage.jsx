import { useEffect, useState } from 'react';
import StatusSummary from '../components/StatusSummary';
import { useAuth } from '../context/authContext';
import { useApi } from '../hooks/useApi';

const MAX_JOBS = 3;

const TITLES = {
  REQUESTER: 'Your requests by status',
  TECHNICIAN: 'Your jobs by status',
  DISPATCHER: 'All requests by status',
};

// One page for all roles: the backend sends the summary that fits the logged-in user.
export default function DashboardPage() {
  const { user } = useAuth();
  const callApi = useApi();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let ignore = false;
    callApi('/dashboard')
      .then((result) => {
        if (ignore) return;
        setData(result);
        setError('');
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [callApi, reloadCount]);

  if (!data) return <p className={error ? 'error' : ''}>{error || 'Loading...'}</p>;

  const total = Object.values(data.countsByStatus).reduce((sum, count) => sum + count, 0);

  return (
    <div>
      <h2>Dashboard</h2>
      <p>
        <button className="secondary" onClick={() => setReloadCount((count) => count + 1)}>Refresh</button>
      </p>
      {error && <p className="error">{error}</p>}

      <h3>{TITLES[user.role]} ({total} in total)</h3>
      <StatusSummary counts={data.countsByStatus} />

      {user.role === 'TECHNICIAN' && (
        <div className="card">
          <h3>Current workload</h3>
          <p>{data.currentWorkload} of {MAX_JOBS} active jobs (assigned or in progress)</p>
        </div>
      )}

      {user.role === 'DISPATCHER' && (
        <>
          <h3>Requests by category</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Requests</th>
                </tr>
              </thead>
              <tbody>
                {data.countsByCategory.map((c) => (
                  <tr key={c.categoryId}>
                    <td>{c.name}</td>
                    <td>{c.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>Technicians</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Technician</th>
                  <th>Active jobs</th>
                  <th>Feedback received</th>
                  <th>Average rating</th>
                </tr>
              </thead>
              <tbody>
                {data.technicians.map((t) => (
                  <tr key={t.technicianId}>
                    <td>{t.fullName}</td>
                    <td>{t.currentWorkload}</td>
                    <td>{t.feedbackCount}</td>
                    <td>{t.averageRating === null ? 'No ratings yet' : `${t.averageRating.toFixed(2)} / 5`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}