import { useEffect, useState } from 'react';
import { useApi } from '../hooks/useApi';
import Field from './Field';

// The dispatcher can assign a technician while the request is still OPEN.
export default function DispatcherActions({ request, onChanged }) {
  const callApi = useApi();
  const [technicians, setTechnicians] = useState([]);
  const [technicianId, setTechnicianId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isOpen = request.status === 'OPEN';

  // the technician list is only needed while the request can still be assigned
  useEffect(() => {
    if (!isOpen) return;
    let ignore = false;
    callApi('/reports/technicians')
      .then((data) => {
        if (!ignore) setTechnicians(data);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [callApi, isOpen]);

  const handleAssign = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await callApi(`/requests/${request.id}/assign`, {
        method: 'POST',
        body: { technicianId: Number(technicianId) }, // the backend wants a number
      });
      onChanged();
    } catch (err) {
      setError(err.message); // for example "This technician already has 3 active jobs"
    } finally {
      setBusy(false);
    }
  };

  if (!isOpen) return null;

  return (
    <form className="card" onSubmit={handleAssign}>
      <h3>Assign a technician</h3>
      <Field label="Technician" as="select" value={technicianId} onChange={(e) => setTechnicianId(e.target.value)} required>
        <option value="">Choose a technician</option>
        {technicians.map((t) => (
          <option key={t.technicianId} value={t.technicianId}>
            {t.fullName} (active jobs: {t.currentWorkload})
          </option>
        ))}
      </Field>
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={busy}>Assign</button>
    </form>
  );
}