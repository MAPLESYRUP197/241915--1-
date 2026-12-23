import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Field from '../components/Field';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import { categoryLabel, useCategories } from '../hooks/useCategories';
import { useApi } from '../hooks/useApi';

const PAGE_SIZE = 5;
const STATUSES = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];
const emptyFilters = { search: '', categoryId: '', status: '', priority: '' };

export default function RequestsPage() {
  const callApi = useApi();
  const { categories } = useCategories();

  const [form, setForm] = useState(emptyFilters); // what the user is typing
  const [filters, setFilters] = useState(emptyFilters); // what was applied with the button
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  // Runs on the first render and again whenever the applied filters or the page change.
  useEffect(() => {
    let ignore = false;
    const params = new URLSearchParams({ page, limit: PAGE_SIZE });
    for (const [key, value] of Object.entries(filters)) {
      if (value) params.set(key, value); // only send filters that are filled in
    }

    callApi(`/requests?${params}`)
      .then((data) => {
        if (ignore) return;
        setResult(data);
        setError('');
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [callApi, filters, page]);

  const change = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const applyFilters = (event) => {
    event.preventDefault();
    setLoading(true);
    setFilters(form);
    setPage(1); // a new search always starts at page 1
  };

  const resetFilters = () => {
    setLoading(true);
    setForm(emptyFilters);
    setFilters(emptyFilters);
    setPage(1);
  };

  const goToPage = (newPage) => {
    setLoading(true);
    setPage(newPage);
  };

  return (
    <div>
      <h2>Requests</h2>

      <form className="filters" onSubmit={applyFilters}>
        <Field label="Search title" value={form.search} onChange={change('search')} />
        <Field label="Category" as="select" value={form.categoryId} onChange={change('categoryId')}>
          <option value="">All</option>
          {(categories || []).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Field>
        <Field label="Status" as="select" value={form.status} onChange={change('status')}>
          <option value="">All</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Field>
        <Field label="Priority" as="select" value={form.priority} onChange={change('priority')}>
          <option value="">All</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </Field>
        <div>
          <button type="submit">Apply</button>
          <button type="button" className="secondary" onClick={resetFilters}>Reset</button>
        </div>
      </form>

      {error && <p className="error">{error}</p>}
      {loading && <p>Loading...</p>}

      {result && !loading && (
        result.items.length === 0 ? (
          <p>No requests found.</p>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((r) => (
                    <tr key={r.id}>
                      <td>{r.id}</td>
                      <td>{r.title}</td>
                      <td>{categoryLabel(categories, r.categoryId)}</td>
                      <td>{r.priority}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td>{new Date(r.createdAt).toLocaleDateString()}</td>
                      <td><Link to={`/requests/${r.id}`}>View</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={result.pagination.page}
              totalPages={result.pagination.totalPages}
              totalItems={result.pagination.totalItems}
              onChange={goToPage}
            />
          </>
        )
      )}
    </div>
  );
}