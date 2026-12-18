import { writeFileSync } from 'node:fs';

// Only write variables selected by the deployment step.
const prefix = 'BT_ENV_';
const lines: string[] = [];

for (const [key, value = ''] of Object.entries(process.env)) {
  if (!key.startsWith(prefix)) {
    continue;
  }

  const encoded = value.includes('\n') ? `"${value.replace(/\r?\n/g, '\\n')}"` : value;

  lines.push(`${key.slice(prefix.length)}=${encoded}`);
}

writeFileSync(process.argv[2], lines.join('\n') + '\n', { mode: 0o600 });
