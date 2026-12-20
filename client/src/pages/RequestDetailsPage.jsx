import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import HistoryTable from '../components/HistoryTable';
import RequesterActions from '../components/RequesterActions';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/authContext';
import { useApi } from '../hooks/useApi';
import { categoryLabel, useCategories } from '../hooks/useCategories';
import DispatcherActions from '../components/DispatcherActions';
import TechnicianActions from '../components/TechnicianActions';

export default function RequestDetailsPage() {
  const { id } = useParams(); // the :id from the URL
  const { user } = useAuth();
  const callApi = useApi();
  const { categories } = useCategories();

  const [request, setRequest] = useState(null);
  const [error, setError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);

  const reload = () => setReloadCount((count) => count + 1); // changing this re-runs the effect

  useEffect(() => {
    let ignore = false;
    callApi(`/requests/${id}`)
      .then((data) => {
        if (ignore) return;
        setRequest(data);
        setError('');
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [callApi, id, reloadCount]);

  if (!request) {
    return (
      <div>
        <p><Link to="/requests">← Back to requests</Link></p>
        {error ? <p className="error">{error}</p> : <p>Loading...</p>}
      </div>
    );
  }

  return (
    <div>
      <p><Link to="/requests">← Back to requests</Link></p>
      <h2>{request.title} <StatusBadge status={request.status} /></h2>
      {error && <p className="error">{error}</p>}

      <div className="card">
        <dl className="details">
          <dt>Request</dt>
          <dd>#{request.id}</dd>
          <dt>Description</dt>
          <dd>{request.description}</dd>
          <dt>Category</dt>
          <dd>{categoryLabel(categories, request.categoryId)}</dd>
          <dt>Location</dt>
          <dd>{request.building}, room {request.room}</dd>
          <dt>Priority</dt>
          <dd>{request.priority}</dd>
          <dt>Technician</dt>
          <dd>{request.assignment ? request.assignment.technicianName : 'Not assigned yet'}</dd>
          {request.resolutionNote && (
            <>
              <dt>Resolution note</dt>
              <dd>{request.resolutionNote}</dd>
            </>
          )}
          <dt>Created</dt>
          <dd>{new Date(request.createdAt).toLocaleString()}</dd>
        </dl>
      </div>

            {user.role === 'REQUESTER' && <RequesterActions request={request} onChanged={reload} />}
            {user.role === 'TECHNICIAN' && <TechnicianActions request={request} onChanged={reload} />}
             {user.role === 'DISPATCHER' && <DispatcherActions request={request} onChanged={reload} />}

      <h3>History</h3>
      <HistoryTable history={request.history} currentUserId={user.id} />
    </div>
  );
}