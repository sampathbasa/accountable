import { formatMoney, formatMoneyShort } from '../lib/money';

export function Money({
  cents,
  short,
  className,
}: {
  cents: number;
  short?: boolean;
  className?: string;
}) {
  return (
    <span className={`mono ${className ?? ''}`}>
      {short ? formatMoneyShort(cents) : formatMoney(cents)}
    </span>
  );
}
