import StatusBadge from './StatusBadge';

const STATUSES = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED'];

// One card per status with its count. counts looks like { OPEN: 2, ASSIGNED: 0, ... }.
export default function StatusSummary({ counts }) {
  return (
    <ul className="stats">
      {STATUSES.map((status) => (
        <li key={status} className="stat">
          <StatusBadge status={status} />
          <strong>{counts[status] ?? 0}</strong>
        </li>
      ))}
    </ul>
  );
}