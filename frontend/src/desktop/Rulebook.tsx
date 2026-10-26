import { AppWindow } from './AppWindow';
import { rulebookEntries } from './rulebookData';

export function Rulebook({ onClose }: { onClose: () => void }) {
  return (
    <AppWindow title="Rulebook" onClose={onClose}>
      <p className="mb-3 text-[14px] text-muted">
        Ravenmoor's official domains and contacts. If it is not on this list, be suspicious.
      </p>
      <table className="w-full border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b-3 border-ink">
            <th className="py-1.5 pr-3">Organisation</th>
            <th className="py-1.5 pr-3">Official domain</th>
            <th className="py-1.5">Notes</th>
          </tr>
        </thead>
        <tbody>
          {rulebookEntries.map((entry) => (
            <tr key={entry.domain} className="border-b-2 border-ink/20">
              <td className="py-1.5 pr-3 font-bold">{entry.organisation}</td>
              <td className="py-1.5 pr-3 font-mono">{entry.domain}</td>
              <td className="py-1.5">{entry.notes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AppWindow>
  );
}
