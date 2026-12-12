import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const webEnvPath = path.join(rootDir, 'web', '.env');

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const map = {};
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    map[key] = val;
  }
  return map;
}

const fileVars = parseEnvFile(webEnvPath);
const requiredFrontend = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'];
const missing = [];

for (const name of requiredFrontend) {
  const val = process.env[name] || fileVars[name];
  if (!val) missing.push(name);
}

if (missing.length > 0) {
  console.error('Missing required frontend environment variables (in web/.env or shell):');
  for (const name of missing) {
    console.error(`  - ${name}`);
  }
  console.error('\nReminder: Edge Function secrets (ELECTRICITY_MAPS_API_KEY, LLM_API_KEY) must be set via `supabase secrets set`.');
  process.exit(1);
}

console.log('All required frontend environment variables are present (values hidden).');
