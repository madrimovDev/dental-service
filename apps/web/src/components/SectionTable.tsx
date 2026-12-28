import type { CSSProperties, ReactNode } from 'react';
import classes from './SectionTable.module.css';

export function SectionCard({
  title,
  note,
  actions,
  children,
}: {
  title: string;
  note?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={classes.card}>
      <div className={classes.head}>
        <div>
          <h2 className={classes.title}>{title}</h2>
          {note && <span className={classes.note}>{note}</span>}
        </div>
        {actions && <div className={classes.actions}>{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export type SectionColumn = { label: string; width: string; end?: boolean };
export type SectionRow = { key: string; cells: ReactNode[]; below?: ReactNode };

export function SectionTable({ columns, rows }: { columns: SectionColumn[]; rows: SectionRow[] }) {
  const cols = { '--cols': columns.map((c) => c.width).join(' ') } as CSSProperties;
  return (
    <div style={cols}>
      <div className={classes.tableHead}>
        {columns.map((c) => (
          <span key={c.label} data-end={c.end || undefined}>
            {c.label}
          </span>
        ))}
      </div>
      {rows.map((row) => (
        <div key={row.key} className={classes.item}>
          <div className={classes.row}>
            {columns.map((c, i) => (
              <div
                key={c.label}
                className={classes.cell}
                data-label={c.label}
                data-end={c.end || undefined}
              >
                {row.cells[i] ?? '—'}
              </div>
            ))}
          </div>
          {row.below}
        </div>
      ))}
    </div>
  );
}
