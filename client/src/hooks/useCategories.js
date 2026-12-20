import { useEffect, useState } from 'react';
import { useApi } from './useApi';

// Loads the active categories once. categories stays null until they have arrived.
export function useCategories() {
  const callApi = useApi();
  const [categories, setCategories] = useState(null);
  const [error, setError] = useState('');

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
  }, [callApi]);

  return { categories, error };
}

// Deactivated categories are not in the list, so fall back to the id.
export function categoryLabel(categories, id) {
  const found = (categories || []).find((c) => c.id === id);
  return found ? found.name : `Category #${id}`;
}