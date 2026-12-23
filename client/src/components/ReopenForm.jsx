import { useState } from 'react';
import Field from './Field';

export default function ReopenForm({ onSubmit, onCancel, busy, error }) {
  const [reason, setReason] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit(reason);
  };

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h3>Reopen request</h3>
      <Field
        label="Why is it not fixed? (10 to 500 characters)"
        as="textarea"
        rows={3}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={busy}>Reopen</button>
      <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
    </form>
  );
}