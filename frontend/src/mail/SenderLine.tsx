import { Avatar } from './Avatar';

export interface SenderLineProps {
  name: string;
  address: string;
  /** The arrival time, shown under the name as "to me · Today 09:14". */
  arrivedAt?: string;
}

/**
 * The sender's name and avatar, with the real address always beside it: lookalikes give themselves
 * away there. The domain is bold, but nothing says whether it is genuine; that is the player's call.
 */
export function SenderLine({ name, address, arrivedAt }: SenderLineProps) {
  const at = address.lastIndexOf('@');
  const local = at === -1 ? '' : address.slice(0, at + 1);
  const domain = at === -1 ? address : address.slice(at + 1);

  return (
    <div className="flex items-center gap-3">
      <Avatar name={name} size="lg" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="text-[17px] font-extrabold text-ink">{name}</span>
          <span
            data-testid="sender-address"
            className="rounded-lg border-[2.5px] border-ink bg-white px-2.5 py-1 font-mono text-[14px] text-ink"
          >
            {'<'}
            {local}
            <strong>{domain}</strong>
            {'>'}
          </span>
        </div>
        {arrivedAt && <span className="text-[13px] text-muted">to me · Today {arrivedAt}</span>}
      </div>
    </div>
  );
}
