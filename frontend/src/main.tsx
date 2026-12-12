import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './styles/tokens.css';
import './styles/global.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import { loadConfig } from './api/config';
import { NETWORK_MESSAGE } from './api/client';
import { EmptyState } from './components/EmptyState';
import { setTeamZone } from './lib/dates';
import { startTheme } from './lib/mode';

async function start() {
  const root = createRoot(document.getElementById('root')!);
  try {
    setTeamZone((await loadConfig()).team_timezone);
  } catch {
    root.render(<EmptyState title={NETWORK_MESSAGE} />);
    return;
  }
  startTheme();
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start();
