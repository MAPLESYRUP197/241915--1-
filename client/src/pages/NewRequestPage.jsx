import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import RequestForm from '../components/RequestForm';
import { useApi } from '../hooks/useApi';
import { useCategories } from '../hooks/useCategories';

const emptyValues = { title: '', description: '', categoryId: '', building: '', room: '', priority: 'MEDIUM' };

export default function NewRequestPage() {
  const callApi = useApi();
  const navigate = useNavigate();
  const { categories, error: loadError } = useCategories();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (payload) => {
    setSaving(true);
    setError('');
    try {
      const created = await callApi('/requests', { method: 'POST', body: payload });
      navigate(`/requests/${created.id}`); // go to the new request
    } catch (err) {
      setError(err.message); // for example "You already have 5 active requests"
      setSaving(false);
    }
  };

  if (!categories) return <p>{loadError || 'Loading...'}</p>;

  return (
    <div>
      <h2>New request</h2>
      <RequestForm
        initial={emptyValues}
        categories={categories}
        onSubmit={handleSubmit}
        submitLabel="Submit request"
        saving={saving}
        error={error}
      />
    </div>
  );
}