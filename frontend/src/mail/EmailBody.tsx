import type { ReactNode } from 'react';
import { gameBus } from '@/events/gameBus';
import type { PublicScenario } from '@/events/types';
import { AttachmentChip } from './AttachmentChip';

type Link = PublicScenario['links'][number];

const PLACEHOLDER = /(\{\{link:[^}]+\}\})/;
const ALONE = /^\s*\{\{link:([^}]+)\}\}\s*$/;
const idOf = (placeholder: string) => placeholder.slice('{{link:'.length, -2);

/**
 * A link in an email. It renders as `href="#"` so a middle-click, ctrl-click or drag cannot leave
 * the game for a real domain (docs/02 §1); the real URL only travels in `linkHovered`.
 */
function EmailLink({ link, variant, onOpen }: { link: Link; variant: 'cta' | 'inline'; onOpen?: () => void }) {
  const hover = (url: string | null) => gameBus.emit('linkHovered', { url });

  return (
    <a
      href="#"
      data-variant={variant}
      onMouseEnter={() => hover(link.href)}
      onMouseLeave={() => hover(null)}
      onFocus={() => hover(link.href)}
      onBlur={() => hover(null)}
      onClick={(event) => {
        event.preventDefault();
        onOpen?.();
      }}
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

export interface EmailBodyProps {
  scenario: PublicScenario;
  /** When the email was opened; a link only opens its page once the email is open. */
  openedAt?: number | null;
  /** Whether the email already has a verdict; its page then opens for review only. */
  decided?: boolean;
}

/** The email's text with its links, plus the attachment as a chip that opens once the email is open. */
export function EmailBody({ scenario, openedAt = null, decided = false }: EmailBodyProps) {
  const links = new Map(scenario.links.map((link) => [link.id, link]));

  // Only a login_page email's link opens the Browser app (it unlocks on Day 3, docs/02 §3); the server
  // accepts Sign in on nothing else. Every other link is for hovering.
  const opener = (link: Link) => {
    const { page } = link;
    if (scenario.kind !== 'login_page' || !page || openedAt === null) return undefined;
    return () => gameBus.emit('linkOpened', { scenarioId: scenario.id, page, openedAt, decided });
  };

  function renderLine(line: string): ReactNode {
    const alone = ALONE.exec(line);
    const aloneLink = alone && links.get(alone[1]!);
    if (aloneLink) return <EmailLink link={aloneLink} variant="cta" onOpen={opener(aloneLink)} />;

    return line.split(PLACEHOLDER).map((part, index) => {
      const link = PLACEHOLDER.test(part) ? links.get(idOf(part)) : undefined;
      return link ? <EmailLink key={index} link={link} variant="inline" onOpen={opener(link)} /> : part;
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
        // Keyed by email, so one email's preview or error never shows under another's chip.
        <AttachmentChip
          key={scenario.id}
          scenarioId={scenario.id}
          name={scenario.attachment.name}
          sizeKb={scenario.attachment.sizeKb}
          enabled={openedAt !== null}
        />
      )}
    </div>
  );
}
