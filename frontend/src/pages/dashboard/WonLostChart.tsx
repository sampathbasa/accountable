import { Link } from 'react-router';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import type { Dashboard } from '../../api/types';
import { formatMonth } from '../../lib/dates';
import styles from './Dashboard.module.css';
import { AXIS_TICK, TOOLTIP_STYLE } from './RevenueChart';

export function WonLostChart({ months }: { months: Dashboard['months'] }) {
  const data = months.map((m) => ({
    label: formatMonth(m.month),
    won: m.won_count,
    lost: m.lost_count,
  }));
  return (
    <section className={styles.panel} aria-label="Deals won and lost">
      <div className={styles.panelHead}>
        <h2>
          <Link to="/deals">Deals won and lost</Link>
        </h2>
        <ul className={styles.legend}>
          <li>
            <span className={styles.swatch} style={{ background: 'var(--chart-won)' }} /> Won
          </li>
          <li>
            <span className={styles.swatch} style={{ background: 'var(--chart-lost)' }} /> Lost
          </li>
        </ul>
      </div>
      <div className={styles.chart} data-testid="won-lost-chart">
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 320, height: 260 }}
        >
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -20 }} barGap={2}>
            <CartesianGrid vertical={false} stroke="var(--gridline)" />
            <XAxis
              dataKey="label"
              tick={{ ...AXIS_TICK, fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              interval={0}
            />
            <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip cursor={{ fill: 'var(--chart-cursor-fill)' }} contentStyle={TOOLTIP_STYLE} />
            <Bar
              dataKey="won"
              name="Won"
              fill="var(--chart-won)"
              radius={[3, 3, 0, 0]}
              isAnimationActive={false}
            />
            <Bar
              dataKey="lost"
              name="Lost"
              fill="var(--chart-lost)"
              radius={[3, 3, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
