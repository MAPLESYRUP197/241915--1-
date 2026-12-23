// npm run race
// Sends many requests at the same moment to show that the database keeps the limits safe.
// Run it right after "npm run seed" (it uses Ali, who starts with 2 active requests).
const API = process.env.API_URL || 'http://localhost:3000/api';

async function call(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(API + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: await response.json() };
}

const login = async (email) =>
  (await call('/auth/login', { method: 'POST', body: { email, password: 'Password123' } })).body.data.accessToken;

const summary = (results) => {
  const counts = {};
  for (const r of results) counts[r.status] = (counts[r.status] || 0) + 1;
  return JSON.stringify(counts);
};

async function main() {
  const ali = await login('ali@campus.test');
  const dina = await login('dina@campus.test');

  // 1) 12 creates at once. Ali already has 2 active requests, so only 3 more may succeed.
  const newRequest = {
    title: 'Race test request',
    description: 'Created by the race test at the same time as many others.',
    categoryId: 1,
    building: 'Block R',
    room: '1',
    priority: 'LOW',
  };
  const creates = await Promise.all(
    Array.from({ length: 12 }, () => call('/requests', { method: 'POST', token: ali, body: newRequest })),
  );
  console.log('12 simultaneous creates ->', summary(creates), '(expected: 3 x 201 and 9 x 409)');

  // 2) the same request assigned to two technicians at once: only one may win
  const created = creates.find((r) => r.status === 201).body.data;
  const assigns = await Promise.all([
    call(`/requests/${created.id}/assign`, { method: 'POST', token: dina, body: { technicianId: 3 } }),
    call(`/requests/${created.id}/assign`, { method: 'POST', token: dina, body: { technicianId: 5 } }),
  ]);
  console.log('2 simultaneous assignments of one request ->', summary(assigns), '(expected: one 200 and one 409)');

  // 3) check what really ended up stored
  const dashboard = await call('/dashboard', { token: ali });
  const counts = dashboard.body.data.countsByStatus;
  const active = counts.OPEN + counts.ASSIGNED + counts.IN_PROGRESS + counts.RESOLVED;
  console.log(`Ali now has ${active} active requests in the database (the limit is 5)`);
  const details = await call(`/requests/${created.id}`, { token: ali });
  console.log(`History rows of request ${created.id}: ${details.body.data.history.length} (expected 2: created + one assignment)`);
}

main();