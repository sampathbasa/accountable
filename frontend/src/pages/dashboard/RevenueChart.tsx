import { Link } from 'react-router';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import type { Dashboard } from '../../api/types';
import { formatMonth } from '../../lib/dates';
import { formatMoney, formatMoneyShort } from '../../lib/money';
import styles from './Dashboard.module.css';

const GREEN = 'var(--chart-won)';
export const AXIS_TICK = {
  fontFamily: 'JetBrains Mono',
  fontSize: 12,
  fill: 'var(--text-secondary)',
};

/** Recharts draws its tooltip box with inline styles, so the mode's colors are passed in. */
export const TOOLTIP_STYLE = {
  backgroundColor: 'var(--panel)',
  border: 'var(--tooltip-border)',
  boxShadow: 'var(--tooltip-shadow)',
  color: 'var(--text)',
};

interface Point {
  month: string;
  label: string;
  value: number;
  solid: number | null;
  dashed: number | null;
}

/**
 * Revenue won by month. This month is still in progress, so the line from last month to this
 * one is dashed with no fill.
 */
export function RevenueChart({ months }: { months: Dashboard['months'] }) {
  const last = months.length - 1;
  const data: Point[] = months.map((m, i) => ({
    month: m.month,
    label: formatMonth(m.month),
    value: m.won_value_cents,
    solid: i < last ? m.won_value_cents : null,
    dashed: i >= last - 1 ? m.won_value_cents : null,
  }));
  const total = months.reduce((sum, m) => sum + m.won_value_cents, 0);
  // The highest complete month; this one is still in progress and says "So far".
  const peak = data
    .slice(0, last)
    .reduce((best, p, i) => (p.value > data[best].value ? i : best), 0);

  const label = (which: 'solid' | 'dashed') =>
    function PointLabel(props: { x?: number | string; y?: number | string; index?: number }) {
      const { x, y, index } = props;
      if (x === undefined || y === undefined || index === undefined) return null;
      const text =
        which === 'dashed' && index === last
          ? 'So far'
          : which === 'solid' && index === peak
            ? formatMoneyShort(data[index].value)
            : null;
      if (!text) return null;
      return (
        <text
          x={Number(x) + (index === last ? 6 : 0)}
          y={Number(y) - 10}
          textAnchor={index === last ? 'end' : 'middle'}
          style={{ ...AXIS_TICK, fill: 'var(--text)', fontWeight: 500 }}
        >
          {text}
        </text>
      );
    };

  return (
    <section className={styles.panel} aria-label="Revenue won">
      <div className={styles.panelHead}>
        <h2>
          <Link to="/deals?stage=won">Revenue won</Link>
        </h2>
        <p className={styles.panelSub}>Last 12 months. {formatMoney(total)} in total</p>
      </div>
      <div className={styles.chart} data-testid="revenue-chart">
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 500, height: 260 }}
        >
          <AreaChart data={data} margin={{ top: 24, right: 16, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={GREEN} stopOpacity={0.3} />
                <stop offset="100%" stopColor={GREEN} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--gridline)" />
            <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <YAxis
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={64}
              tickFormatter={(v: number) => formatMoneyShort(v)}
            />
            <Tooltip
              formatter={(v) => formatMoney(Number(v))}
              labelStyle={{ fontWeight: 600 }}
              contentStyle={TOOLTIP_STYLE}
              cursor={{ stroke: 'var(--chart-cursor-line)' }}
            />
            <Area
              type="linear"
              dataKey="solid"
              name="Won"
              stroke={GREEN}
              strokeWidth={2.5}
              fill="url(#revenueFill)"
              dot={{ r: 3, fill: GREEN, strokeWidth: 0 }}
              activeDot={{ stroke: 'var(--panel)' }}
              label={label('solid')}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Area
              type="linear"
              dataKey="dashed"
              name="So far this month"
              stroke={GREEN}
              strokeWidth={2.5}
              strokeDasharray="4 4"
              fill="none"
              dot={(props: { cx?: number; cy?: number; index?: number }) =>
                props.index === last && props.cx !== undefined && props.cy !== undefined ? (
                  <circle
                    key="so-far"
                    cx={props.cx}
                    cy={props.cy}
                    r={4.5}
                    fill="var(--chart-marker)"
                  />
                ) : (
                  <g key={`d${props.index}`} />
                )
              }
              label={label('dashed')}
              tooltipType="none"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
