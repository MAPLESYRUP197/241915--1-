import { useCallback, useEffect, useState } from 'react';
import { useApi } from './useApi';

// Loads the active categories. categories stays null until they have arrived.
// Call reload() after you change a category, to fetch the list again.
export function useCategories() {
  const callApi = useApi();
  const [categories, setCategories] = useState(null);
  const [error, setError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  useEffect(() => {
    let ignore = false; // ignore the answer if the page was left before it arrived
    callApi('/categories')
      .then((data) => {
        if (!ignore) setCategories(data);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [callApi, reloadCount]);

  return { categories, error, reload };
}

// Deactivated categories are not in the list, so fall back to the id.
export function categoryLabel(categories, id) {
  const found = (categories || []).find((c) => c.id === id);
  return found ? found.name : `Category #${id}`;
}