import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import EditRequestForm from './EditRequestForm';
import FeedbackForm from './FeedbackForm';
import ReopenForm from './ReopenForm';

// What the owner of a request may do. The buttons follow the status,
// but the backend is the one that really enforces the rules.
export default function RequesterActions({ request, onChanged }) {
  const callApi = useApi();
  const [mode, setMode] = useState(null); // null, 'edit' or 'reopen'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // sends POST /requests/:id/<action>, then asks the page to reload
  const run = async (action, body) => {
    setBusy(true);
    setError('');
    try {
      await callApi(`/requests/${request.id}/${action}`, { method: 'POST', body });
      setMode(null);
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = () => {
    if (window.confirm('Cancel this request? This cannot be undone.')) run('cancel');
  };

  const close = () => {
    if (window.confirm('Confirm that the work is finished and close this request?')) run('close');
  };

  if (mode === 'edit') {
    return (
      <EditRequestForm
        request={request}
        onCancel={() => setMode(null)}
        onSaved={() => {
          setMode(null);
          onChanged();
        }}
      />
    );
  }

  return (
    <div className="actions">
      {mode !== 'reopen' && error && <p className="error">{error}</p>} {/* the reopen form shows its own error */}

      {request.status === 'OPEN' && (
        <>
          <button onClick={() => setMode('edit')}>Edit</button>
          <button className="danger" onClick={cancel} disabled={busy}>Cancel request</button>
        </>
      )}

      {(request.status === 'ASSIGNED' || request.status === 'IN_PROGRESS') && (
        <p>A technician is working on this request, so it can no longer be edited or cancelled.</p>
      )}

      {request.status === 'RESOLVED' && mode !== 'reopen' && (
        <>
          <button onClick={close} disabled={busy}>Confirm and close</button>
          <button className="secondary" onClick={() => setMode('reopen')}>Reopen</button>
        </>
      )}

      {mode === 'reopen' && (
        <ReopenForm
          busy={busy}
          error={error}
          onCancel={() => setMode(null)}
          onSubmit={(reason) => run('reopen', { reason })}
        />
      )}

      {request.status === 'CLOSED' && <FeedbackForm requestId={request.id} />}
    </div>
  );
}