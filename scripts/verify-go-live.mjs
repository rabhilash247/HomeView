import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const webEnvPath = path.join(rootDir, 'web', '.env');

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const raw of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    out[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
  return out;
}

const env = { ...loadEnv(webEnvPath), ...process.env };
const url = env.VITE_SUPABASE_URL;
const anonKey = env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in web/.env first.');
  process.exit(1);
}

async function main() {
  let failures = 0;

  // 1. Verify RLS blocks anonymous access to private tables
  for (const table of ['homes', 'appliances', 'device_connections', 'energy_readings']) {
    const res = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    });
    const rows = res.ok ? await res.json() : [];
    if (Array.isArray(rows) && rows.length > 0) {
      console.error(`FAIL: Anonymous read returned rows from ${table} (check RLS!)`);
      failures++;
    } else {
      console.log(`PASS: RLS protects ${table} from anonymous reads`);
    }
  }

  // 2. Verify vault_secret_id cannot be selected via REST
  const vaultRes = await fetch(`${url}/rest/v1/device_connections?select=vault_secret_id&limit=1`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
  });
  if (vaultRes.ok) {
    console.error('FAIL: device_connections.vault_secret_id is selectable!');
    failures++;
  } else {
    console.log('PASS: device_connections.vault_secret_id is blocked from client select');
  }

  // 3. Verify Edge Functions respond (OPTIONS CORS preflight)
  for (const fn of ['grid-status', 'grid-refresh', 'device-connect', 'device-sync', 'assistant']) {
    const res = await fetch(`${url}/functions/v1/${fn}`, { method: 'OPTIONS' });
    if (!res.ok) {
      console.error(`FAIL: Edge Function ${fn} returned HTTP ${res.status}`);
      failures++;
    } else {
      console.log(`PASS: Edge Function ${fn} is reachable`);
    }
  }

  if (failures > 0) {
    console.error(`\nVerification failed with ${failures} issue(s).`);
    process.exit(1);
  }
  console.log('\nAll go-live checks passed.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
