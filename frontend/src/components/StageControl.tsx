import { STAGE_COLORS, STAGE_LABELS, STAGES, type Stage } from '../lib/stages';
import styles from './StageControl.module.css';

interface Props {
  stage: Stage;
  onChange: (stage: Stage) => void;
  disabled?: boolean;
}

/** Six stage buttons in their badge colors; the current one solid. */
export function StageControl({ stage, onChange, disabled }: Props) {
  return (
    <div className={styles.control} role="group" aria-label="Stage">
      {STAGES.map((s) => {
        const c = STAGE_COLORS[s];
        const current = s === stage;
        return (
          <button
            key={s}
            type="button"
            className={styles.stage}
            aria-pressed={current}
            disabled={disabled}
            style={{
              background: current ? c.solid : c.badge,
              color: current ? c.solidText : c.badgeText,
            }}
            onClick={() => !current && onChange(s)}
          >
            {STAGE_LABELS[s]}
            {current && <span className="visually-hidden"> (current stage)</span>}
          </button>
        );
      })}
    </div>
  );
}
