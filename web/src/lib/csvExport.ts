export interface HistoryCsvRow {
  date: string;
  direction: 'shared' | 'received' | 'ev';
  counterparty: string;
  kw: number;
  duration_min: number;
  delivered_kwh: number;
  price_per_kwh: number;
  amount_rs: number;
  status: string;
  note: string;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSharingHistoryCsv(rows: HistoryCsvRow[], periodLabel: string): void {
  const headers = [
    'Date',
    'Direction',
    'Counterparty',
    'Power (kW)',
    'Duration (min)',
    'Delivered (kWh)',
    'Price (Rs/kWh)',
    'Amount (Rs)',
    'Status',
    'Note',
  ];

  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.date,
        r.direction,
        r.counterparty,
        r.kw.toFixed(2),
        r.duration_min,
        r.delivered_kwh.toFixed(2),
        r.price_per_kwh.toFixed(2),
        r.amount_rs.toFixed(2),
        r.status,
        r.note,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `homeview-sharing-history-${periodLabel.toLowerCase().replace(/\s+/g, '-')}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
