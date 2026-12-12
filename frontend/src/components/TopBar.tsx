import styles from './TopBar.module.css';
import { TopSearch } from './TopSearch';
import { UserMenu } from './UserMenu';

export function TopBar() {
  return (
    <header className={styles.bar}>
      <TopSearch />
      <UserMenu />
    </header>
  );
}
