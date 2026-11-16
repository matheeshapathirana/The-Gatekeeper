import { cn } from '@/lib/utils';

// The Final frames' avatar colours, picked by sender so the same sender always looks the same.
const COLOURS = ['bg-[#00b8a9]', 'bg-royal', 'bg-[#7c4dff]', 'bg-orange', 'bg-[#8a8aa3]'];

function colourFor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLOURS[hash % COLOURS.length]!;
}

/** A round initial for a sender. */
export function Avatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full border-[2.5px] border-ink font-display leading-none text-paper',
        size === 'lg' ? 'size-11 text-[20px]' : 'size-10 text-[18px]',
        colourFor(name),
      )}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
