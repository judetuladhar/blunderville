import { readFileSync, appendFileSync } from 'node:fs';

const workerPath = '.svelte-kit/cloudflare/_worker.js';
const exportLine = "\nexport { ClassroomSessionDO } from '../../src/lib/server/do/ClassroomSessionDO';\n";

const content = readFileSync(workerPath, 'utf8');
if (!content.includes('ClassroomSessionDO')) {
	appendFileSync(workerPath, exportLine);
}
