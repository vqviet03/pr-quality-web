// Runs the shell with only the given module(s) mounted, against the dev API: npm run dev:module quality[,runs]
import { spawn } from 'node:child_process';
const modules = process.argv[2];
if (!modules) { console.error('Usage: npm run dev:module <hub|projects|quality|runs|admin>[,...]'); process.exit(1); }
spawn('npm', ['run', 'dev', '-w', '@prq/shell'], { stdio: 'inherit', env: { ...process.env, VITE_MODULES: modules } }).on('exit', (c) => process.exit(c ?? 0));
