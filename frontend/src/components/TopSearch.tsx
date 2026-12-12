import { Search } from 'lucide-react';
import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';

import { MIN_SEARCH_LENGTH, useSearch, type SearchResults } from '../api/search';
import { splitMatch } from '../lib/highlight';
import { StageBadge } from './Badge';
import styles from './TopSearch.module.css';

const DEBOUNCE_MS = 150;
// Matches the table pages' search parameter (see useUrlState and DataTable).
const TABLE_SEARCH_PARAM = 'q';

type GroupKey = keyof SearchResults;

const GROUPS: { key: GroupKey; label: string; path: string }[] = [
  { key: 'organizations', label: 'Organizations', path: '/organizations' },
  { key: 'contacts', label: 'Contacts', path: '/contacts' },
  { key: 'deals', label: 'Deals', path: '/deals' },
];

interface Entry {
  id: string;
  href: string;
}

interface ResultEntry extends Entry {
  kind: 'result';
  name: string;
  detail: string | null;
  stage: SearchResults['deals']['items'][number]['stage'];
}

interface MoreEntry extends Entry {
  kind: 'more';
  label: string;
}

interface ListedGroup {
  key: GroupKey;
  label: string;
  entries: (ResultEntry | MoreEntry)[];
}

function detailOf(group: GroupKey, item: Record<string, unknown>): string | null {
  const value = group === 'organizations' ? item.industry : item.organization_name;
  return typeof value === 'string' && value !== '' ? value : null;
}

function listGroups(results: SearchResults, text: string): ListedGroup[] {
  return GROUPS.flatMap(({ key, label, path }) => {
    const { total, items } = results[key];
    if (items.length === 0) return [];
    const entries: (ResultEntry | MoreEntry)[] = items.map((item) => ({
      kind: 'result',
      id: `${key}-${item.id}`,
      href: `${path}/${item.id}`,
      name: item.name,
      detail: detailOf(key, item),
      stage: 'stage' in item ? item.stage : null,
    }));
    if (total > items.length) {
      const query = new URLSearchParams({ [TABLE_SEARCH_PARAM]: text });
      entries.push({
        kind: 'more',
        id: `${key}-more`,
        href: `${path}?${query}`,
        label: `Show all ${total} in ${label}`,
      });
    }
    return [{ key, label, entries }];
  });
}

function Highlighted({ name, search }: { name: string; search: string }) {
  const split = splitMatch(name, search);
  if (!split) return <>{name}</>;
  return (
    <>
      {split.before}
      <strong>{split.match}</strong>
      {split.after}
    </>
  );
}

/** Waits for typing to pause before the text is used. */
function useSettled(text: string) {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}

export function TopSearch() {
  const navigate = useNavigate();
  const listId = useId();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const settled = useSettled(text);
  const search = useSearch(settled);

  const trimmed = text.trim();
  const upToDate = settled.trim() === trimmed && trimmed.length >= MIN_SEARCH_LENGTH;
  const groups = upToDate && search.data ? listGroups(search.data, trimmed) : null;
  const entries = groups?.flatMap((group) => group.entries) ?? [];
  const showList = open && groups !== null;
  const activeId = showList && active >= 0 ? `${listId}-${entries[active]?.id}` : undefined;

  function change(value: string) {
    setText(value);
    setActive(-1);
    setOpen(true);
  }

  function choose(entry: Entry) {
    setText('');
    setOpen(false);
    setActive(-1);
    void navigate(entry.href);
  }

  function move(step: number) {
    if (!showList || entries.length === 0) return;
    const count = entries.length;
    setActive((current) => {
      if (current < 0) return step > 0 ? 0 : count - 1;
      return (current + step + count) % count;
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) setOpen(true);
      else move(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter' && showList && entries[active]) {
      event.preventDefault();
      choose(entries[active]);
    } else if (event.key === 'Escape') {
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.box}>
        <Search size={16} aria-hidden="true" />
        <input
          role="combobox"
          type="text"
          value={text}
          placeholder="Search organizations, contacts and deals"
          aria-label="Search organizations, contacts and deals"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          onChange={(e) => change(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
      </div>
      <div className={styles.popup} hidden={!showList}>
        <div id={listId} role="listbox" aria-label="Search results">
          {groups?.map((group) => (
            <GroupList
              key={group.key}
              group={group}
              listId={listId}
              search={trimmed}
              activeId={activeId}
              onChoose={choose}
            />
          ))}
        </div>
        {groups?.length === 0 && (
          <p className={styles.empty} role="status">
            No organizations, contacts or deals match &ldquo;{trimmed}&rdquo;
          </p>
        )}
      </div>
    </div>
  );
}

interface GroupListProps {
  group: ListedGroup;
  listId: string;
  search: string;
  activeId: string | undefined;
  onChoose: (entry: Entry) => void;
}

function GroupList({ group, listId, search, activeId, onChoose }: GroupListProps) {
  const labelId = `${listId}-${group.key}-label`;
  return (
    <div role="group" aria-labelledby={labelId}>
      <div id={labelId} className={styles.groupLabel}>
        {group.label}
      </div>
      {group.entries.map((entry) => {
        const id = `${listId}-${entry.id}`;
        return (
          <div
            key={entry.id}
            id={id}
            role="option"
            aria-selected={id === activeId}
            className={entry.kind === 'more' ? styles.more : styles.result}
            data-active={id === activeId || undefined}
            // The box keeps focus and handles the keys (aria-activedescendant); these cover an
            // option focused some other way, such as by a screen reader.
            tabIndex={-1}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onChoose(entry);
            }}
            // Keeps the box focused, so the click isn't lost to the blur that closes the list.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChoose(entry)}
          >
            {entry.kind === 'more' ? entry.label : <ResultLines entry={entry} search={search} />}
          </div>
        );
      })}
    </div>
  );
}

function ResultLines({ entry, search }: { entry: ResultEntry; search: string }) {
  return (
    <>
      <span className={styles.name}>
        <Highlighted name={entry.name} search={search} />
      </span>
      {(entry.detail || entry.stage) && (
        <span className={styles.detail}>
          {entry.detail && <span className={styles.detailText}>{entry.detail}</span>}
          {entry.stage && <StageBadge stage={entry.stage} />}
        </span>
      )}
    </>
  );
}
