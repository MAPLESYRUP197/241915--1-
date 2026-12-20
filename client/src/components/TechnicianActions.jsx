import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import Field from './Field';

// What the assigned technician may do. The backend checks that the request really is his.
export default function TechnicianActions({ request, onChanged }) {
  const callApi = useApi();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // sends POST /requests/:id/<action>, then asks the page to reload
  const run = async (action, body) => {
    setBusy(true);
    setError('');
    try {
      await callApi(`/requests/${request.id}/${action}`, { method: 'POST', body });
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = (event) => {
    event.preventDefault();
    run('resolve', { resolutionNote: note });
  };

  return (
    <div className="actions">
      {error && <p className="error">{error}</p>}

      {request.status === 'ASSIGNED' && (
        <button onClick={() => run('start')} disabled={busy}>Start work</button>
      )}

      {request.status === 'IN_PROGRESS' && (
        <form className="card" onSubmit={handleResolve}>
          <h3>Finish the job</h3>
          <Field
            label="What did you do? (20 to 1000 characters)"
            as="textarea"
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button type="submit" disabled={busy}>Mark as resolved</button>
        </form>
      )}

      {request.status === 'RESOLVED' && <p>Waiting for the requester to confirm or reopen.</p>}
    </div>
  );
}