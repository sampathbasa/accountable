import { Outlet } from 'react-router';

import styles from './Layout.module.css';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function Layout() {
  return (
    <div className={styles.shell}>
      <Sidebar />
      <div className={styles.column}>
        <TopBar />
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
