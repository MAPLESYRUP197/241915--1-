import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useCategories } from '../hooks/useCategories';
import RequestForm from './RequestForm';

export default function EditRequestForm({ request, onSaved, onCancel }) {
  const callApi = useApi();
  const { categories, error: loadError } = useCategories();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!categories) return <p>{loadError || 'Loading...'}</p>;

  // If the request's category was deactivated, keep it selectable so the form still shows it.
  const options = categories.some((c) => c.id === request.categoryId)
    ? categories
    : [...categories, { id: request.categoryId, name: `Category #${request.categoryId} (inactive)` }];

  const initial = {
    title: request.title,
    description: request.description,
    categoryId: String(request.categoryId),
    building: request.building,
    room: request.room,
    priority: request.priority,
  };

  const handleSubmit = async (changes) => {
    setSaving(true);
    setError('');
    try {
      await callApi(`/requests/${request.id}`, { method: 'PATCH', body: changes });
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <h3>Edit request</h3>
      <RequestForm
        initial={initial}
        categories={options}
        onSubmit={handleSubmit}
        submitLabel="Save changes"
        saving={saving}
        error={error}
        onlyChanges
      />
      <p><button className="secondary" onClick={onCancel}>Cancel editing</button></p>
    </div>
  );
}