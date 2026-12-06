export default function Table({ columns, children, className = "" }) {
  return (
    <div className={`ui-table-wrap ${className}`}>
      <table className="ui-table">
        {columns && (
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key || col.label} style={col.style}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
