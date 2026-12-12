export function formatIstDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export function formatIstTime(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export function formatIstHour24(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export function formatKw(value: number, digits = 1): string {
  return `${value.toFixed(digits)} kW`;
}

export function formatRs(value: number, digits = 2): string {
  return `Rs ${value.toFixed(digits)}`;
}

export function formatRupeeSymbol(value: number, digits = 1): string {
  return `₹${value.toFixed(digits)}`;
}

export function formatDurationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  return hours === 1 ? '1 hour' : `${hours} hours`;
}

export function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'U';
  return clean.slice(0, 2).toUpperCase();
}
