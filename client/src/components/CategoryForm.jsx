import { useState } from 'react';
import Field from './Field';

// One form for creating and editing a category.
// onlyChanges = (edit mode) send only the fields that were changed.
export default function CategoryForm({ initial, onSubmit, submitLabel, saving, onCancel, onlyChanges = false }) {
  const [values, setValues] = useState(initial);
  const [notice, setNotice] = useState('');

  const change = (key) => (event) => setValues({ ...values, [key]: event.target.value });

  const handleSubmit = (event) => {
    event.preventDefault();
    const payload = {};
    for (const key of Object.keys(values)) {
      if (onlyChanges && values[key] === initial[key]) continue;
      payload[key] = values[key];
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
      <Field label="Name" value={values.name} onChange={change('name')} />
      <Field label="Description" as="textarea" rows={2} value={values.description} onChange={change('description')} />
      {notice && <p>{notice}</p>}
      <button type="submit" disabled={saving}>{submitLabel}</button>
      {onCancel && <button type="button" className="secondary" onClick={onCancel}>Cancel</button>}
    </form>
  );
}
