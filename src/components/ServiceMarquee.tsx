import styles from "./ServiceMarquee.module.css";

const ITEMS = [
  "Rent a Car",
  "Airport Transfers",
  "Private Island Tours",
  "Wedding Car Hire",
  "VIP Chauffeur",
  "Suzuki Wagon R",
  "Toyota HiAce",
  "Toyota Aqua",
  "Mercedes-Benz C200",
  "Toyota Prado LC150",
];

export function ServiceMarquee() {
  const repeated = [...ITEMS, ...ITEMS];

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
