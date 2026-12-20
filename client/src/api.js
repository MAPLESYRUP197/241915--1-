const API_URL = import.meta.env.VITE_API_URL;

// One place for every call to the backend.
export async function api(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const json = await response.json();

  if (!response.ok) {
    // Nest sends the error message as text, or as a list of texts for validation errors
    const message = Array.isArray(json.message) ? json.message.join(', ') : json.message;
    const error = new Error(message || 'Something went wrong');
    error.status = response.status;
    throw error;
  }

  return json.data; // successful replies are wrapped as { success, data, requestId }
}
