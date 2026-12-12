import { Card } from '@/components/ui/Card';

export function SolarStoryCard({ narrative }: { narrative: string }) {
  return (
    <Card className="p-4 md:p-5 border border-white/10 bg-gradient-to-br from-white/[0.04] to-transparent">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#ffd60a]">
        Today&apos;s Solar Story
      </p>
      <p className="text-[13.5px] text-neutral-100 mt-1.5 leading-relaxed">{narrative}</p>
    </Card>
  );
}
