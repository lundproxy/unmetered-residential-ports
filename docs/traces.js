// Generated with npm run build
(() => {
// Node.js 24 · One job at a time per port is a planning policy, not a provider limit.
const defaults = {"ports":3,"jobs":16,"cycle":10,"duration":4,"reserve":1,"elapsed":6,"horizon":30};
const bounds = {
  ports: [1, 200], jobs: [1, 50000], cycle: [3, 30], duration: [1, 60],
  reserve: [0, 29], elapsed: [0, 29], horizon: [1, 240],
};

function validate(options) {
  for (const [field, [min, max]] of Object.entries(bounds)) {
    const n = options[field];
    if (!Number.isInteger(n) || n < min || n > max) throw Error(field + ': use an integer from ' + min + ' to ' + max);
  }
  if (options.elapsed >= options.cycle) throw Error('Elapsed time must be less than the rotation cycle.');
  if (options.reserve >= options.cycle) throw Error('Reserve less time than a full rotation cycle.');
}

// All times are integer minutes relative to now. Ends are exclusive.
function windowsFor(input) {
  validate(input);
  const { cycle, duration, reserve, elapsed, horizon } = input;
  const windows = [];
  for (let begin = -elapsed; begin < horizon; begin += cycle) {
    const start = Math.max(0, begin);
    const rotation = begin + cycle;
    const end = Math.min(rotation, horizon);
    const cutoff = Math.max(start, Math.min(horizon, rotation - reserve));
    const slots = Math.floor((cutoff - start) / duration);
    const starts = Array.from({ length: slots }, (_, n) => start + n * duration);
    windows.push({ start, end, rotation, cutoff, starts });
  }
  return windows;
}

function capacity(input) {
  const windows = windowsFor(input);
  const { jobs, ports } = input;
  const perPort = windows.reduce((sum, w) => sum + w.starts.length, 0);
  const slots = perPort * ports;
  const minimumPorts = perPort ? Math.ceil(jobs / perPort) : null;
  let left = jobs;
  for (const window of windows) {
    window.scheduled = Math.min(left, window.starts.length * ports);
    left -= window.scheduled;
  }
  return { input, perPort, slots, minimumPorts, scheduled: jobs - left, remaining: left, windows };
}

window.LAB_DATA = { defaults, capacity, bounds, script: "// Node.js 24 · One job at a time per port is a planning policy, not a provider limit.\nexport const defaults = {\"ports\":3,\"jobs\":16,\"cycle\":10,\"duration\":4,\"reserve\":1,\"elapsed\":6,\"horizon\":30};\nexport const bounds = {\n  ports: [1, 200], jobs: [1, 50000], cycle: [3, 30], duration: [1, 60],\n  reserve: [0, 29], elapsed: [0, 29], horizon: [1, 240],\n};\n\nfunction validate(options) {\n  for (const [field, [min, max]] of Object.entries(bounds)) {\n    const n = options[field];\n    if (!Number.isInteger(n) || n < min || n > max) throw Error(field + ': use an integer from ' + min + ' to ' + max);\n  }\n  if (options.elapsed >= options.cycle) throw Error('Elapsed time must be less than the rotation cycle.');\n  if (options.reserve >= options.cycle) throw Error('Reserve less time than a full rotation cycle.');\n}\n\n// All times are integer minutes relative to now. Ends are exclusive.\nexport function windowsFor(input) {\n  validate(input);\n  const { cycle, duration, reserve, elapsed, horizon } = input;\n  const windows = [];\n  for (let begin = -elapsed; begin < horizon; begin += cycle) {\n    const start = Math.max(0, begin);\n    const rotation = begin + cycle;\n    const end = Math.min(rotation, horizon);\n    const cutoff = Math.max(start, Math.min(horizon, rotation - reserve));\n    const slots = Math.floor((cutoff - start) / duration);\n    const starts = Array.from({ length: slots }, (_, n) => start + n * duration);\n    windows.push({ start, end, rotation, cutoff, starts });\n  }\n  return windows;\n}\n\nexport function capacity(input) {\n  const windows = windowsFor(input);\n  const { jobs, ports } = input;\n  const perPort = windows.reduce((sum, w) => sum + w.starts.length, 0);\n  const slots = perPort * ports;\n  const minimumPorts = perPort ? Math.ceil(jobs / perPort) : null;\n  let left = jobs;\n  for (const window of windows) {\n    window.scheduled = Math.min(left, window.starts.length * ports);\n    left -= window.scheduled;\n  }\n  return { input, perPort, slots, minimumPorts, scheduled: jobs - left, remaining: left, windows };\n}\n\n// Command line\nimport { parseArgs } from 'node:util';\nimport { pathToFileURL } from 'node:url';\n\nif (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {\n  try {\n    const options = Object.fromEntries(Object.keys(defaults).map(key => [key, { type: 'string' }]));\n    const { values } = parseArgs({ options });\n    const input = { ...defaults };\n    for (const [key, value] of Object.entries(values)) {\n      if (!/^[0-9]+$/.test(value)) throw Error('Expected whole minutes or counts for ' + key);\n      input[key] = Number(value);\n    }\n    const result = capacity(input);\n    console.log(JSON.stringify(result, null, 2));\n  } catch (error) {\n    console.error(error.message);\n    process.exitCode = 2;\n  }\n}\n" };
})();
