import { Plus } from 'lucide-react';
import { useState } from 'react';

import { useDashboard } from '../api/dashboard';
import { ActivityForm } from '../components/ActivityForm';
import { Button } from '../components/Button';
import { DealForm } from '../components/DealForm';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { formatFullDate, todayISO } from '../lib/dates';
import styles from './dashboard/Dashboard.module.css';
import { FollowUps } from './dashboard/FollowUps';
import { RecentActivity } from './dashboard/RecentActivity';
import { RevenueChart } from './dashboard/RevenueChart';
import { SalesFunnel } from './dashboard/SalesFunnel';
import { TopPanel } from './dashboard/TopPanel';
import { WonLostChart } from './dashboard/WonLostChart';

export function Dashboard() {
  const dashboard = useDashboard();
  const [dialog, setDialog] = useState<'activity' | 'deal' | null>(null);
  const data = dashboard.data;
  const close = (open: boolean) => !open && setDialog(null);

  return (
    <>
      <PageHeader title="Dashboard" subtitle={formatFullDate(data?.today ?? todayISO())}>
        <Button onClick={() => setDialog('activity')}>Log activity</Button>
        <Button variant="primary" icon={<Plus />} onClick={() => setDialog('deal')}>
          Add deal
        </Button>
      </PageHeader>

      {dashboard.isError ? (
        <EmptyState title={dashboard.error.message} />
      ) : !data ? (
        <EmptyState title="Loading the dashboard" />
      ) : (
        <div className={styles.grid}>
          <TopPanel data={data} />
          <div className={styles.halves}>
            <RevenueChart months={data.months} />
            <SalesFunnel funnel={data.funnel} />
          </div>
          <div className={styles.thirds}>
            <WonLostChart months={data.months} />
            <FollowUps data={data} />
            <RecentActivity recent={data.recent} />
          </div>
        </div>
      )}

      <ActivityForm
        open={dialog === 'activity'}
        onOpenChange={close}
        context={{ from: 'anywhere' }}
      />
      <DealForm open={dialog === 'deal'} onOpenChange={close} />
    </>
  );
}
