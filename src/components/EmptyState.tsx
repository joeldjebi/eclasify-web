import { Icon, type IconName } from "./Icon";
import styles from "./Page.module.css";

export function EmptyState({ icon = "sparkles", title, children }: { icon?: IconName; title: string; children?: React.ReactNode }) {
  return (
    <div className={styles.empty}>
      <span className={styles.emptyIcon}>
        <Icon name={icon} size={30} />
      </span>
      <p className={styles.emptyTitle}>{title}</p>
      {children}
    </div>
  );
}
