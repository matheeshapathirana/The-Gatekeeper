import { cn } from '@/lib/utils';

export interface StaffBadgeProps {
  displayName: string;
  role?: string;
  idLine?: string;
  className?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function StaffBadge({
  displayName,
  role = 'Cyber-safety Officer',
  idLine = 'ID 0042 · VALID UNTIL 4 DEC 2026',
  className,
}: StaffBadgeProps) {
  const cleanName = displayName.trim() || 'New Recruit';
  const initials = getInitials(cleanName);

  return (
    <div className={cn('relative flex flex-col items-center select-none', className)}>
      {/* Hanging lanyard straps coming down from ceiling */}
      <div className="relative flex h-[160px] w-[140px] justify-center overflow-hidden">
        {/* Left strap */}
        <div className="absolute -top-10 left-[26px] h-[220px] w-[26px] -rotate-8 border-3 border-ink bg-royal shadow-sm" />
        {/* Right strap */}
        <div className="absolute -top-10 right-[26px] h-[220px] w-[26px] rotate-8 border-3 border-ink bg-royal shadow-sm" />
      </div>

      {/* Metal clip */}
      <div className="relative -mt-6 z-20 flex h-[36px] w-[56px] items-center justify-center rounded-[8px] border-3 border-ink bg-[#c0c0d0] shadow-sm">
        <div className="h-[12px] w-[24px] rounded-[3px] border-2 border-ink bg-[#8a8aa3]" />
      </div>

      {/* Main Badge Card */}
      <div className="relative -mt-3 z-10 w-[320px] sm:w-[330px] overflow-hidden rounded-[22px] border-4 border-ink bg-white shadow-[10px_10px_0px_0px_#1b1b2f]">
        {/* Top Header */}
        <div className="flex flex-col items-center border-b-4 border-ink bg-royal pb-[14px] pt-[24px]">
          <span className="font-display text-[22px] leading-tight text-paper">
            RAVENMOOR
          </span>
          <span className="font-mono text-[12px] font-bold tracking-wider text-sun">
            SECURITY OFFICE · STAFF
          </span>
        </div>

        {/* Badge Body */}
        <div className="flex flex-col items-center gap-[10px] px-4 py-[20px]">
          {/* Avatar / Photo */}
          <div className="flex size-[118px] items-center justify-center rounded-full border-4 border-ink bg-sun shadow-[3px_3px_0px_0px_#1b1b2f]">
            <span className="font-display text-[50px] leading-none text-ink">
              {initials}
            </span>
          </div>

          {/* Name */}
          <h3 className="w-full truncate text-center font-display text-[32px] leading-tight text-ink">
            {cleanName}
          </h3>

          {/* Role */}
          <p className="font-body text-[16px] font-extrabold text-muted">
            {role}
          </p>

          {/* Level Pill */}
          <div className="rounded-full border-2 border-ink bg-mint px-[12px] py-[4px]">
            <span className="font-display text-[13px] tracking-wide text-ink">
              LEVEL 1 · TRAINEE
            </span>
          </div>

          {/* Barcode */}
          <div
            aria-hidden="true"
            className="flex h-[38px] w-[220px] items-center justify-between overflow-hidden"
          >
            {[4.8, 3.2, 6.4, 1.6, 3.2, 1.6, 6.4, 3.2, 4.8, 1.6, 4.8, 3.2, 1.6, 3.2, 4.8, 1.6, 4.8, 1.6, 1.6, 1.6].map(
              (width, i) => (
                <div
                  key={i}
                  style={{ width: `${width}px` }}
                  className="h-full bg-ink"
                />
              ),
            )}
          </div>

          {/* ID Line */}
          <p className="font-mono text-[11px] font-bold text-muted">
            {idLine}
          </p>
        </div>
      </div>

      {/* Handwritten annotation pointing to the badge */}
      {/*<div*/}
      {/*  aria-hidden="true"*/}
      {/*  className="pointer-events-none absolute -right-[140px] top-[140px] hidden xl:flex flex-col items-start rotate-6 select-none"*/}
      {/*>*/}
      {/*  <span className="font-handwriting text-[29px] font-bold leading-tight text-ink whitespace-nowrap">*/}
      {/*    your badge updates*/}
      {/*    <br />*/}
      {/*    as you type!*/}
      {/*  </span>*/}
      {/*  <svg*/}
      {/*    viewBox="0 0 60 70"*/}
      {/*    className="mt-1 h-[60px] w-[50px] stroke-ink fill-none stroke-[3] stroke-linecap-round stroke-linejoin-round"*/}
      {/*  >*/}
      {/*    /!* Curved arrow pointing down-left towards badge *!/*/}
      {/*    <path d="M 45 10 Q 15 25 15 55" />*/}
      {/*    <path d="M 5 45 L 15 55 L 28 47" />*/}
      {/*  </svg>*/}
      {/*</div>*/}
    </div>
  );
}
