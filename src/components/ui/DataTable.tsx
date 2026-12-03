import type { ReactNode } from 'react';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
}

/** Tableau administratif générique : colonnes déclaratives, défilement horizontal sur mobile. */
export function DataTable<T>({
  rows,
  columns,
  getRowId,
  empty,
  minWidth = 740,
}: {
  rows: T[];
  columns: Column<T>[];
  getRowId: (row: T) => string;
  empty?: ReactNode;
  minWidth?: number;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm" style={{ minWidth }}>
        <thead className="border-y border-forest/10 bg-[#f7f7f1] text-muted">
          <tr>
            {columns.map(c => (
              <th key={c.key} scope="col" className="px-5 py-4 font-medium">
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={getRowId(row)} className="border-b border-forest/10 hover:bg-[#f7f7f1]">
              {columns.map(c => (
                <td key={c.key} className={c.className ?? 'px-5 py-4'}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && empty}
    </div>
  );
}
