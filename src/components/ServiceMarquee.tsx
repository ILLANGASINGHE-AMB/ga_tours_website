import styles from "./ServiceMarquee.module.css";

export function ServiceMarquee({ items }: { items: string[] }) {
  const repeated = [...items, ...items];

  return (
    <div
      className={styles.wrap}
      aria-label="GA Tours services and fleet highlights"
      data-no-reveal
    >
      <div className={styles.track}>
        {repeated.map((label, idx) => (
          <span key={`${label}-${idx}`} className={styles.item}>
            <span className={styles.diamond} aria-hidden="true" />
            <span>{label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
