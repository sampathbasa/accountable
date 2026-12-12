import { afterEach, describe, expect, it, vi } from 'vitest';

const CONFIG = {
  supabase_url: 'http://auth.test',
  supabase_publishable_key: 'publishable-key',
  team_timezone: 'Europe/London',
};

async function freshConfig() {
  vi.resetModules();
  return import('./config');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('loadConfig', () => {
  it('fetches the config once and keeps it', async () => {
    const fetchMock = vi.fn(async () => Response.json(CONFIG));
    vi.stubGlobal('fetch', fetchMock);
    const { loadConfig } = await freshConfig();

    const [first, second] = await Promise.all([loadConfig(), loadConfig()]);
    const third = await loadConfig();

    expect(first).toEqual(CONFIG);
    expect(second).toBe(first);
    expect(third).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/config');
  });

  it('asks again after a failure', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
      .mockResolvedValueOnce(Response.json(CONFIG));
    vi.stubGlobal('fetch', fetchMock);
    const { loadConfig } = await freshConfig();

    await expect(loadConfig()).rejects.toThrow('502');
    await expect(loadConfig()).resolves.toEqual(CONFIG);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
