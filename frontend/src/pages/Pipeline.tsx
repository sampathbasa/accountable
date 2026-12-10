import { Plus } from 'lucide-react';
import { useState } from 'react';

import { usePipeline } from '../api/pipeline';
import { Button } from '../components/Button';
import { DealForm } from '../components/DealForm';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { SearchBox } from '../components/SearchBox';
import { todayISO } from '../lib/dates';
import { formatMoney } from '../lib/money';
import type { Stage } from '../lib/stages';
import { Board } from './pipeline/Board';
import styles from './pipeline/Pipeline.module.css';

export function Pipeline() {
  const pipeline = usePipeline();
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState<{ stage?: Stage } | null>(null);
  const board = pipeline.data;

  return (
    <>
      <PageHeader title="Pipeline" subtitle="Drag a card to change its stage or its place">
        {board && (
          <div className={styles.totals} aria-label="Open deals">
            <div>
              <p className="secondary">Open value</p>
              <p className={styles.total} data-testid="open-value">
                {formatMoney(board.open_value_cents)}
              </p>
            </div>
            <div>
              <p className="secondary">Expected revenue</p>
              <p className={styles.total} data-testid="open-expected">
                {formatMoney(board.open_expected_cents)}
              </p>
            </div>
          </div>
        )}
        <SearchBox value={search} onChange={setSearch} placeholder="Search deals" />
        <Button variant="primary" icon={<Plus />} onClick={() => setAdding({})}>
          Add deal
        </Button>
      </PageHeader>

      {pipeline.isError ? (
        <EmptyState title={pipeline.error.message} />
      ) : board ? (
        <Board
          board={board}
          search={search}
          today={todayISO()}
          onAdd={(stage) => setAdding({ stage })}
        />
      ) : (
        <EmptyState title="Loading the pipeline" />
      )}

      <DealForm
        open={adding !== null}
        onOpenChange={(open) => !open && setAdding(null)}
        stage={adding?.stage}
      />
    </>
  );
}
