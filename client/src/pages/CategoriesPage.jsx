import { useState } from 'react';
import CategoryForm from '../components/CategoryForm';
import { useApi } from '../hooks/useApi';
import { useCategories } from '../hooks/useCategories';

const emptyValues = { name: '', description: '' };

// Dispatcher only: create, edit and deactivate categories.
export default function CategoriesPage() {
  const callApi = useApi();
  const { categories, error: loadError, reload } = useCategories();
  const [editingId, setEditingId] = useState(null);
  const [formKey, setFormKey] = useState(0); // changing the key empties the create form
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // one helper for every change; returns true when the backend accepted it
  const send = async (path, method, body) => {
    setSaving(true);
    setError('');
    try {
      await callApi(path, { method, body });
      reload();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const create = async (payload) => {
    if (await send('/categories', 'POST', payload)) setFormKey((key) => key + 1);
  };

  const update = async (id, payload) => {
    if (await send(`/categories/${id}`, 'PATCH', payload)) setEditingId(null);
  };

  const deactivate = async (category) => {
    if (window.confirm(`Deactivate "${category.name}"? New requests can no longer use it.`)) {
      await send(`/categories/${category.id}`, 'PATCH', { active: false });
    }
  };

  if (!categories) return <p>{loadError || 'Loading...'}</p>;

  return (
    <div>
      <h2>Categories</h2>
      {error && <p className="error">{error}</p>}

      <div className="card">
        <h3>Add a category</h3>
        <CategoryForm key={formKey} initial={emptyValues} onSubmit={create} submitLabel="Add category" saving={saving} />
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Description</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {categories.map((c) => (
              <tr key={c.id}>
                {editingId === c.id ? (
                  <td colSpan={4}>
                    <CategoryForm
                      initial={{ name: c.name, description: c.description }}
                      onSubmit={(payload) => update(c.id, payload)}
                      submitLabel="Save changes"
                      saving={saving}
                      onCancel={() => setEditingId(null)}
                      onlyChanges
                    />
                  </td>
                ) : (
                  <>
                    <td>{c.id}</td>
                    <td>{c.name}</td>
                    <td>{c.description}</td>
                    <td>
                      <button onClick={() => { setError(''); setEditingId(c.id); }}>Edit</button>
                      <button className="danger" onClick={() => deactivate(c)} disabled={saving}>Deactivate</button>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Only active categories are listed. A deactivated category disappears from here, but old requests keep it.</p>
    </div>
  );
}