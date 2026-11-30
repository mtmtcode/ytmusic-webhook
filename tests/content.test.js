import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

test('DOM observer debounces, waits for complete/stable metadata, and survives replaced player', async () => {
  const code = await readFile(new URL('../content.js', import.meta.url), 'utf8');
  let time = 0, timer, observer, present = true, title = '', artist = '';
  const sent = [];
  const bar = { querySelector(selector) {
    if (selector.includes('title')) return { textContent: title };
    return { textContent: artist ? `${artist} • Album • 2023年` : '' };
  } };
  const context = {
    document: { documentElement: {}, querySelector: selector => selector === 'video' ? { paused: false } : present ? bar : null, addEventListener() {} },
    chrome: { runtime: { async sendMessage(message) { sent.push(message); return { ok: true }; } } },
    MutationObserver: class { constructor(fn) { observer = fn; } observe() {} },
    setTimeout(fn) { timer = fn; return 1; }, setInterval() {},
    Date: { now: () => time }
  };
  vm.runInNewContext(code, context);
  async function advance() { time += 500; const fn = timer; timer = null; fn?.(); await Promise.resolve(); await Promise.resolve(); }
  title = 'A'; observer(); observer();
  await advance(); assert.equal(sent.length, 0); // Artist has not arrived.
  artist = 'Artist'; observer(); await advance(); await advance();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].song.artist, 'Artist');
  observer(); await advance(); assert.equal(sent.length, 1);
  title = 'Temporary'; observer(); await advance();
  title = 'B'; observer(); await advance(); await advance();
  assert.equal(sent.length, 2); assert.equal(sent[1].song.title, 'B');
  present = false; observer(); await advance();
  present = true; title = 'C'; observer(); await advance(); await advance();
  assert.equal(sent.length, 3); assert.equal(sent[2].song.title, 'C');
  title = 'シュガーラッシュ'; artist = 'さくらみこ、星街すいせい';
  observer(); await advance(); await advance();
  assert.equal(sent.length, 4);
  assert.equal(sent[3].song.artist, 'さくらみこ、星街すいせい');
  // A change to the second artist must also be reported.
  artist = 'さくらみこ、別のアーティスト';
  observer(); await advance(); await advance();
  assert.equal(sent.length, 5);
  assert.equal(sent[4].song.artist, 'さくらみこ、別のアーティスト');
});

test('pauses are reported only after they last about three seconds', async () => {
  const code = await readFile(new URL('../content.js', import.meta.url), 'utf8');
  let time = 0, timer, observer, paused = false;
  const sent = [];
  const bar = { querySelector: selector => ({ textContent: selector.includes('title') ? 'A' : 'Artist • Album' }) };
  const context = {
    document: { documentElement: {}, querySelector: selector => selector === 'video' ? { paused } : bar, addEventListener() {} },
    chrome: { runtime: { async sendMessage(message) { sent.push(message); return { ok: true }; } } },
    MutationObserver: class { constructor(fn) { observer = fn; } observe() {} },
    setTimeout(fn) { timer = fn; return 1; }, setInterval() {},
    Date: { now: () => time }
  };
  vm.runInNewContext(code, context);
  async function advance() { time += 500; const fn = timer; timer = null; fn?.(); await Promise.resolve(); await Promise.resolve(); }
  observer(); await advance(); await advance();
  assert.deepEqual(sent.map(message => message.song.playing), [true]);
  paused = true; observer();
  for (let i = 0; i < 4; i++) await advance(); // A short gap, such as between tracks.
  paused = false; observer(); await advance(); await advance();
  assert.ok(sent.every(message => message.song.playing)); // Heartbeats may repeat the playing state.
  paused = true; observer();
  for (let i = 0; i < 5; i++) await advance();
  assert.ok(sent.every(message => message.song.playing));
  for (let i = 0; i < 3; i++) await advance();
  assert.equal(sent.at(-1).song.playing, false);
});
