const CARBON_STOPS: Array<{ value: number; rgb: [number, number, number] }> = [
  { value: 0, rgb: [58, 168, 87] },
  { value: 150, rgb: [181, 212, 74] },
  { value: 300, rgb: [236, 220, 71] },
  { value: 450, rgb: [212, 169, 58] },
  { value: 650, rgb: [181, 112, 45] },
  { value: 900, rgb: [143, 59, 34] },
  { value: 1200, rgb: [85, 41, 15] },
  { value: 1500, rgb: [28, 15, 5] },
];

export function getCarbonColor(intensity: number): string {
  const clamped = Math.max(0, Math.min(1500, intensity));
  for (let i = 0; i < CARBON_STOPS.length - 1; i++) {
    const a = CARBON_STOPS[i]!;
    const b = CARBON_STOPS[i + 1]!;
    if (clamped >= a.value && clamped <= b.value) {
      const t = (clamped - a.value) / (b.value - a.value);
      const r = Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * t);
      const g = Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * t);
      const bl = Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * t);
      return `rgb(${r}, ${g}, ${bl})`;
    }
  }
  return '#7b8a91';
}

export function getCarbonVerdict(intensity: number): {
  label: 'Clean now' | 'Moderate' | 'High carbon';
  tone: 'green' | 'amber' | 'red';
} {
  if (intensity < 200) return { label: 'Clean now', tone: 'green' };
  if (intensity > 450) return { label: 'High carbon', tone: 'red' };
  return { label: 'Moderate', tone: 'amber' };
}
