import styles from './Sidebar.module.css';

/** A ring split into the four open stage colors, with the name beside it. */
export function Logo() {
  const r = 11;
  const c = 16;
  const arc = (from: number, to: number) => {
    const a = (deg: number) => ((deg - 90) * Math.PI) / 180;
    const [x1, y1] = [c + r * Math.cos(a(from)), c + r * Math.sin(a(from))];
    const [x2, y2] = [c + r * Math.cos(a(to)), c + r * Math.sin(a(to))];
    return `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`;
  };
  return (
    <div className={styles.logo}>
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <g fill="none" strokeWidth="7">
          <path d={arc(0, 90)} stroke="#06D6A0" />
          <path d={arc(90, 180)} stroke="#118AB2" />
          <path d={arc(180, 270)} stroke="#F78C6B" />
          <path d={arc(270, 360)} stroke="#FFC145" />
        </g>
      </svg>
      <span className={styles.name}>Accountable</span>
    </div>
  );
}
