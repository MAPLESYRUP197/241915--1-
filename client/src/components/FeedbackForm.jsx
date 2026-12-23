import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import Field from './Field';

export default function FeedbackForm({ requestId }) {
  const callApi = useApi();
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [doneMessage, setDoneMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const body = { rating: Number(rating) };
    if (comment.trim()) body.comment = comment; // the comment is optional
    try {
      await callApi(`/requests/${requestId}/feedback`, { method: 'POST', body });
      setDoneMessage('Feedback submitted. Thank you!');
    } catch (err) {
      if (err.status === 409) setDoneMessage('Feedback was already submitted for this request.');
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (doneMessage) return <p className="success">{doneMessage}</p>;

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h3>Rate the repair</h3>
      <Field label="Rating" as="select" value={rating} onChange={(e) => setRating(e.target.value)}>
        {[5, 4, 3, 2, 1].map((n) => (
          <option key={n} value={n}>{n}</option>
        ))}
      </Field>
      <Field label="Comment (optional)" as="textarea" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={busy}>Send feedback</button>
    </form>
  );
}