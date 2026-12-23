import { useState } from 'react';
import { api } from '../api';
import Field from './Field';

export default function RegisterForm({ onRegistered }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api('/auth/register', { method: 'POST', body: { fullName, email, password } });
      onRegistered();
    } catch (err) {
      setError(err.message); // the backend's own message, for example "Email is already registered"
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h2>Create account</h2>
      <Field label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
      <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <Field label="Password (8+ characters, a letter and a digit)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      <button type="submit" disabled={loading}>
        {loading ? 'Creating...' : 'Register'}
      </button>
    </form>
  );
}