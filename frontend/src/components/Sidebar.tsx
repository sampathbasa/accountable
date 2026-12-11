import { Building2, Columns3, DollarSign, LayoutDashboard, Users } from 'lucide-react';
import { NavLink } from 'react-router';

import { Logo } from './Logo';
import { ModeToggle } from './ModeToggle';
import styles from './Sidebar.module.css';

const LINKS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/pipeline', label: 'Pipeline', icon: Columns3 },
  { to: '/deals', label: 'Deals', icon: DollarSign },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/organizations', label: 'Organizations', icon: Building2 },
];

export function Sidebar() {
  return (
    <aside className={styles.sidebar}>
      <Logo />
      <p className={styles.tagline}>Every customer, every deal.</p>
      <nav aria-label="Sections">
        <ul className={styles.menu}>
          {LINKS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
              >
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <ModeToggle />
    </aside>
  );
}
