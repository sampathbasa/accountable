import { Link } from 'react-router';
import { Funnel, FunnelChart, LabelList, ResponsiveContainer } from 'recharts';

import type { Dashboard } from '../../api/types';
import { formatMoneyShort } from '../../lib/money';
import { STAGE_COLORS, STAGE_LABELS } from '../../lib/stages';
import styles from './Dashboard.module.css';

export function SalesFunnel({ funnel }: { funnel: Dashboard['funnel'] }) {
  // Bands keep a minimum width so a small stage still shows its name.
  const top = Math.max(...funnel.map((f) => f.value_cents), 1);
  const data = funnel.map((f) => ({
    name: STAGE_LABELS[f.stage],
    value: Math.max(f.value_cents, top * 0.28),
    fill: STAGE_COLORS[f.stage].solid,
    text: STAGE_COLORS[f.stage].solidText,
  }));

  return (
    <section className={styles.panel} aria-label="Sales funnel">
      <div className={styles.panelHead}>
        <h2>
          <Link to="/deals">Sales funnel</Link>
        </h2>
        <p className={styles.panelSub}>Deals added in the last 12 months</p>
      </div>
      <div className={styles.funnel}>
        <div className={styles.chart} data-testid="funnel-chart">
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 260, height: 260 }}
          >
            <FunnelChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
              <Funnel
                dataKey="value"
                data={data}
                isAnimationActive={false}
                lastShapeType="rectangle"
                stroke="var(--panel)"
                strokeWidth={2}
              >
                <LabelList
                  position="center"
                  dataKey="name"
                  content={(props) => {
                    const { x, y, width, height, value, index } = props as {
                      x: number;
                      y: number;
                      width: number;
                      height: number;
                      value: string;
                      index: number;
                    };
                    // A narrow band (Negotiation on a phone) is slimmer at
                    // its middle than at the top, so shrink the label to
                    // fit that middle width instead of spilling outside.
                    // Wide bands keep the usual 14px, so desktop is unchanged.
                    const next = data[index + 1]?.value ?? data[index].value;
                    const middleWidth = (width * (1 + next / data[index].value)) / 2;
                    const fontSize = Math.min(
                      14,
                      Math.max(9, (middleWidth - 10) / (value.length * 0.54)),
                    );
                    return (
                      <text
                        x={x + width / 2}
                        y={y + height / 2}
                        textAnchor="middle"
                        dominantBaseline="central"
                        style={{
                          fontFamily: 'Instrument Sans',
                          fontSize,
                          fontWeight: 600,
                          fill: data[index].text,
                        }}
                      >
                        {value}
                      </text>
                    );
                  }}
                />
              </Funnel>
            </FunnelChart>
          </ResponsiveContainer>
        </div>
        <ol className={styles.funnelFigures}>
          {funnel.map((f) => (
            <li key={f.stage}>
              <div>
                <span className={styles.funnelValue}>{formatMoneyShort(f.value_cents)}</span>
                <span className={styles.funnelCount}>
                  {f.count} {f.count === 1 ? 'deal' : 'deals'}
                </span>
              </div>
              {f.carried_pct !== null && (
                <span className={styles.carried}>{f.carried_pct}% carried on</span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
