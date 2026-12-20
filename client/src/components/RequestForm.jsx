import { useState } from 'react';
import Field from './Field';

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];

// One form for both creating and editing a request.
// initial = the starting values, categories = options for the select,
// onlyChanges = (edit mode) send only the fields the user actually changed.
export default function RequestForm({ initial, categories, onSubmit, submitLabel, saving, error, onlyChanges = false }) {
  const [values, setValues] = useState(initial);
  const [notice, setNotice] = useState('');

  const change = (key) => (event) => setValues({ ...values, [key]: event.target.value });

  const handleSubmit = (event) => {
    event.preventDefault();
    const payload = {};
    for (const key of Object.keys(values)) {
      if (onlyChanges && values[key] === initial[key]) continue;
      payload[key] = key === 'categoryId' ? Number(values[key]) : values[key]; // the backend wants a number
    }
    if (onlyChanges && Object.keys(payload).length === 0) {
      setNotice('Nothing was changed.');
      return;
    }
    setNotice('');
    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit}>
      <Field label="Title" value={values.title} onChange={change('title')} />
      <Field label="Description" as="textarea" rows={4} value={values.description} onChange={change('description')} />
      <Field label="Category" as="select" value={values.categoryId} onChange={change('categoryId')} required>
        <option value="">Choose a category</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </Field>
      <Field label="Building" value={values.building} onChange={change('building')} />
      <Field label="Room" value={values.room} onChange={change('room')} />
      <Field label="Priority" as="select" value={values.priority} onChange={change('priority')}>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>{p}</option>
        ))}
      </Field>
      {notice && <p>{notice}</p>}
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={saving}>{saving ? 'Saving...' : submitLabel}</button>
    </form>
  );
}