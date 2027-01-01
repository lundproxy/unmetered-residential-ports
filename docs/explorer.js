(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { script } = window.LAB_DATA;
  const choice = id => $(id).querySelector('[aria-pressed=true]').value;
  const mark = (el, yes) => el.setAttribute('aria-pressed', String(yes));
  const tag = (name, value, className = '') => {
    const el = document.createElement(name);
    el.textContent = value;
    el.className = className;
    return el;
  };
  function bind(id, callback) {
    const buttons = [...$(id).querySelectorAll('button')];
    for (const button of buttons) button.onclick = () => {
      for (const item of buttons) mark(item, button === item);
      callback();
    };
  }
  function save(name, value, type) {
    const url = URL.createObjectURL(new Blob([value], { type }));
    const anchor = document.createElement('a');
    anchor.download = name;
    anchor.href = url;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  let current, full;
  function showSource() {
    if (!current) return;
    const [start, end] = excerpts[choice('code-switch')];
    $('source').textContent = full.slice(full.indexOf(start), full.indexOf(end, full.indexOf(start))).trimEnd();
  }
  function update(result, source) {
    $('fallback').hidden = true;
    $('copy').textContent = 'Copy script';
    current = result;
    full = source;
    for (const id of ['copy', 'download', 'export']) $(id).disabled = !result;
    if (result) showSource();
    else $('source').textContent = 'Correct the values above to download a program.';
  }
  const { defaults } = window.LAB_DATA;
  function apply(result, settings) {
    update(result, script.replace(/^export const defaults = .*;$/m,
      () => 'export const defaults = ' + JSON.stringify(settings) + ';'));
  }
  function rowFor(n) {
    const row = tag('button', '', 'row');
    row.onclick = () => select(n);
    return row;
  }
  function select(index) {
    [...$('visual').children].forEach((el, n) => mark(el, n === index));
    $('reason').textContent = explain(index);
  }
  if (location.hash === '#gateway') $('gateway').open = true;
  const excerpts = {
    first: ['export function windowsFor(', 'export function capacity('],
    second: ['export function capacity(', '// Command line'],
  };
  $('command').textContent = 'node capacity.mjs';
  function explain(index) {
    const w = current.windows[index];
    const starts = w.starts.length ? 'Possible starts per port: +' + w.starts.join(', +') + ' min.' :
      'No full job fits in this window.';
    return starts + ' The rotation is at +' + w.rotation + ' min. Green shows available job slots, blue is spare time, and amber marks the buffer.';
  }
  function range() {
    const first = $('first').valueAsNumber, end = first + $('ports').valueAsNumber - 1;
    $('host').textContent = !current || !$('first').checkValidity() || !Number.isInteger(first) || end > 65535
      ? 'Enter a valid range within 1–65535.' : 'Assigned host · ' + first + '–' + end;
  }
  function render() {
    const input = Object.fromEntries(Object.keys(defaults).map(key => [key, $(key).valueAsNumber]));
    let result;
    try {
      result = window.LAB_DATA.capacity(input);
    } catch (e) {
      update(null, '');
      $('error').textContent = e.message;
      $('error').hidden = false;
      $('visual').replaceChildren();
      for (const id of ['summary', 'plan', 'reason']) $(id).textContent = '';
      range();
      return;
    }
    $('error').hidden = true;
    apply(result, input);
    range();
    $('plan').textContent = result.minimumPorts === null ? 'No job fits · change the timing' :
      result.perPort + ' slots per port · ' + result.minimumPorts + ' ports needed';
    $('visual').replaceChildren(...result.windows.map((w, n) => {
      const row = rowFor(n);
      const chart = tag('span', '', 'mini');
      chart.setAttribute('aria-hidden', 'true');
      const available = w.starts.length * input.duration;
      for (let minute = w.start; minute < w.end; minute++) {
        const cell = tag('i', '', minute >= w.cutoff ? 'pad' : minute - w.start < available ? '' : 'idle');
        chart.append(cell);
      }
      row.append(tag('small', w.start + '–' + w.end), chart,
        tag('span', w.starts.length + '/port', 'accent'), tag('span', w.scheduled + ' jobs', 'tag ' + (w.scheduled ? '' : 'shelf')));
      return row;
    }));
    $('summary').textContent = result.scheduled + ' scheduled · ' + result.remaining + ' waiting';
    select(0);
  }
  for (const id of Object.keys(defaults)) $(id).oninput = render;
  $('first').oninput = range;
  for (const [id, patch] of Object.entries({now: {elapsed: 0}, reset: {}, long: {duration: 10}})) {
    $(id).onclick = () => {
      for (const [key, val] of Object.entries({ ...defaults, ...patch })) $(key).value = val;
      render();
    };
  }
  bind('code-switch', showSource);
  $('copy').onclick = async () => {
    const source = full;
    try {
      await navigator.clipboard.writeText(source);
      if (source === full) $('copy').textContent = 'Copied';
    } catch {
      if (source !== full) return;
      $('fallback').hidden = false;
      $('selected').value = source;
      $('selected').select();
    }
  };
  $('download').onclick = () => save('capacity.mjs', full, 'text/plain;charset=utf-8');
  $('export').onclick = () => save('capacity.json', JSON.stringify(current, null, 2) + '\n', 'application/json');
  render();
})();
