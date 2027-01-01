import { readFileSync, writeFileSync } from 'node:fs';

// Embed the same pure functions in the static page and in the downloaded CLI.
const script = readFileSync('examples/capacity.mjs', 'utf8').replaceAll('\r\n', '\n');
const parts = script.split('// Command line');
if (parts.length !== 2) throw Error('Missing CLI boundary');
const model = parts[0].replace(/^export /gm, '');
const output = '// Generated with npm run build\n(() => {\n' + model +
  'window.LAB_DATA = { defaults, capacity, bounds, script: ' + JSON.stringify(script) + ' };\n})();\n';
const file = 'docs/traces.js';
if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8').replaceAll('\r\n', '\n') !== output) throw Error('Run npm run build and review the diff');
} else writeFileSync(file, output);
console.log('Lab and CLI model match.');
