import type { ReactNode } from 'react';

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function FormattedReply({ content }: { content: string }) {
  const lines = content.split('\n').filter((line) => line.trim().length > 0);

  return (
    <div className="flex flex-col gap-2">
      {lines.map((raw, idx) => {
        const trimmed = raw.trim();
        const isBullet = trimmed.startsWith('- ') || trimmed.startsWith('• ');
        if (isBullet) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-neutral-400 leading-relaxed select-none">•</span>
              <span className="leading-relaxed">{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return (
          <p key={idx} className="leading-relaxed">
            {renderInlineBold(trimmed)}
          </p>
        );
      })}
    </div>
  );
}
