import type { ReactNode } from 'react';
import { gameBus } from '@/events/gameBus';
import type { PublicScenario } from '@/events/types';

type Link = PublicScenario['links'][number];

const PLACEHOLDER = /(\{\{link:[^}]+\}\})/;
const ALONE = /^\s*\{\{link:([^}]+)\}\}\s*$/;
const idOf = (placeholder: string) => placeholder.slice('{{link:'.length, -2);

/**
 * A link in an email. It renders as `href="#"` so a middle-click, ctrl-click or drag cannot leave
 * the game for a real domain (docs/02 §1); the real URL only travels in `linkHovered`.
 */
function EmailLink({ link, variant }: { link: Link; variant: 'cta' | 'inline' }) {
  const hover = (url: string | null) => gameBus.emit('linkHovered', { url });

  return (
    <a
      href="#"
      data-variant={variant}
      onMouseEnter={() => hover(link.href)}
      onMouseLeave={() => hover(null)}
      onFocus={() => hover(link.href)}
      onBlur={() => hover(null)}
      onClick={(event) => event.preventDefault()}
      onAuxClick={(event) => event.preventDefault()}
      className={
        variant === 'cta'
          ? 'inline-block rounded-[6px] border-3 border-dashed border-ink bg-link-blue px-[22px] py-3 text-[16px] font-semibold text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal'
          : 'text-link-blue underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal'
      }
    >
      {link.text}
    </a>
  );
}

/** The email's text with its links, plus the attachment as a chip that does nothing yet. */
export function EmailBody({ scenario }: { scenario: PublicScenario }) {
  const links = new Map(scenario.links.map((link) => [link.id, link]));

  function renderLine(line: string): ReactNode {
    const alone = ALONE.exec(line);
    const aloneLink = alone && links.get(alone[1]!);
    if (aloneLink) return <EmailLink link={aloneLink} variant="cta" />;

    return line.split(PLACEHOLDER).map((part, index) => {
      const link = PLACEHOLDER.test(part) ? links.get(idOf(part)) : undefined;
      return link ? <EmailLink key={index} link={link} variant="inline" /> : part;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="text-[16px] leading-normal text-ink">
        {scenario.body.split('\n').map((line, index) => (
          <p key={index} className="min-h-6">
            {renderLine(line)}
          </p>
        ))}
      </div>

      {scenario.attachment && (
        <div className="flex w-fit items-center gap-2 rounded-[10px] border-2 border-ink bg-paper px-3 py-2 text-[14px] font-bold text-ink">
          <span aria-hidden="true">📎</span>
          {scenario.attachment.name}
          <span className="font-normal text-muted">({scenario.attachment.sizeKb} KB)</span>
        </div>
      )}
    </div>
  );
}
