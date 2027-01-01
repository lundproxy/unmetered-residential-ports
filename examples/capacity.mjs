// Node.js 24 · One job at a time per port is a planning policy, not a provider limit.
export const defaults = {"ports":3,"jobs":16,"cycle":10,"duration":4,"reserve":1,"elapsed":6,"horizon":30};
export const bounds = {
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
export function windowsFor(input) {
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

export function capacity(input) {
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

// Command line
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = Object.fromEntries(Object.keys(defaults).map(key => [key, { type: 'string' }]));
    const { values } = parseArgs({ options });
    const input = { ...defaults };
    for (const [key, value] of Object.entries(values)) {
      if (!/^[0-9]+$/.test(value)) throw Error('Expected whole minutes or counts for ' + key);
      input[key] = Number(value);
    }
    const result = capacity(input);
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
