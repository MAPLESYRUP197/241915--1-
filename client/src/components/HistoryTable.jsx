// The audit trail of one request, oldest first (the backend already sorts it).
export default function HistoryTable({ history, currentUserId }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>When</th>
            <th>Change</th>
            <th>By</th>
            <th>Note</th>
          </tr>
        </thead>
        <tbody>
          {history.map((entry) => (
            <tr key={entry.id}>
              <td>{new Date(entry.createdAt).toLocaleString()}</td>
              <td>{entry.oldStatus ? `${entry.oldStatus} → ${entry.newStatus}` : `Created as ${entry.newStatus}`}</td>
              <td>{entry.actorId === currentUserId ? 'You' : `User #${entry.actorId}`}</td>
              <td>{entry.note || '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}