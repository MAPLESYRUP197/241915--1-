import { useState } from 'react';
import { api } from './api';

export default function App() {
  const [message, setMessage] = useState('Not tested yet'); // state

  // event handler
  const testConnection = async () => {
    try {
      const data = await api('/auth/login', {
        method: 'POST',
        body: { email: 'ali@campus.test', password: 'Password123' },
      });
      setMessage(`Connected! Logged in as ${data.user.fullName} (${data.user.role})`);
    } catch (error) {
      setMessage(`Failed: ${error.message}`);
    }
  };

  return (
    <div style={{ padding: 24 }}>
      <h1>FixFlow</h1>
      <button onClick={testConnection}>Test backend connection</button>
      <p>{message}</p>
    </div>
  );
}