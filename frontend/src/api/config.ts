// The few settings the browser needs from the backend. Fetched once, kept for the page's life.

export interface AppConfig {
  supabase_url: string;
  supabase_publishable_key: string;
  team_timezone: string;
}

let pending: Promise<AppConfig> | null = null;

async function fetchConfig(): Promise<AppConfig> {
  const response = await fetch('/api/config');
  if (!response.ok) throw new Error(`Config request failed with ${response.status}`);
  return (await response.json()) as AppConfig;
}

export function loadConfig(): Promise<AppConfig> {
  pending ??= fetchConfig().catch((error: unknown) => {
    pending = null; // Try again on the next call rather than keeping a failure.
    throw error;
  });
  return pending;
}
