// Data-integrity checks for the extracted, derived data the site publishes.
// Run: node --test scripts/tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const pub = (...p) => path.join(ROOT, 'public', ...p);
const json = (...p) => JSON.parse(fs.readFileSync(pub(...p), 'utf8'));

test('every mission record has provenance, samples in time order and its required outcome', () => {
  const dir = pub('data', 'dronecore');
  const files = fs.readdirSync(dir).filter((f) => f.startsWith('mission-'));
  assert.equal(files.length, 16, '8 demonstrations × 2 autopilots');
  for (const f of files) {
    const m = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    assert.equal(m.provenance.tier, 'sitl', `${f}: tier`);
    assert.match(m.provenance.commit, /^[0-9a-f]{7}/, `${f}: commit`);
    assert.ok(['ArduCopter', 'PX4'].includes(m.autopilot), `${f}: autopilot`);
    for (let i = 1; i < m.samples.length; i++) assert.ok(m.samples[i][0] >= m.samples[i - 1][0], `${f}: time order at ${i}`);
    assert.ok(m.expected.includes(m.metrics.outcome), `${f}: outcome ${m.metrics.outcome} is the required one`);
  }
});

test('nothing claims a tier above SITL', () => {
  const all = [];
  const walk = (v) => {
    if (v && typeof v === 'object') {
      if (typeof v.tier === 'string') all.push(v.tier);
      Object.values(v).forEach(walk);
    }
  };
  for (const f of fs.readdirSync(pub('data', 'dronecore')).filter((x) => x.endsWith('.json'))) walk(json('data', 'dronecore', f));
  assert.ok(all.length > 0);
  for (const t of all) assert.ok(['model', 'dataset', 'sitl'].includes(t), `unexpected tier ${t}`);
});

test('SITL summary is 48 of 48 over 16 lanes', () => {
  const { rows } = json('data', 'dronecore', 'sitl-summary.json');
  assert.equal(rows.length, 16);
  assert.equal(rows.reduce((a, l) => a + l.passed, 0), 48);
  assert.equal(rows.reduce((a, l) => a + l.runs, 0), 48);
});

test('GNSS-denied conditions: 9 of 12 met, as the site says', () => {
  const g = json('data', 'dronecore', 'gnss.json');
  assert.equal(g.conditions.length, 12);
  assert.equal(g.conditions.filter((c) => c.pass).length, 9);
  for (const c of g.conditions) assert.equal(c.pass, c.passed === c.n);
});

test('GNSS leg traces carry the fields the chart reads', () => {
  const g = json('data', 'dronecore', 'gnss.json');
  for (const t of [...g.sitl_leg_doc45.trials, ...g.sitl_leg_control.trials]) {
    for (const f of ['t', 'err_m', 'sigma3_m']) assert.ok(t.trace_fields.includes(f), f);
    assert.ok(t.trace.length > 10);
  }
});

test('every image the vision manifest names exists', () => {
  const m = json('data', 'vision-manifest.json');
  for (const s of m.cadastraai.inria.samples)
    for (const k of ['image.webp', 'gt-overlay.png', 'e1-overlay.png', 'e4-overlay.png', 'e1-error.png', 'e4-error.png'])
      assert.ok(fs.existsSync(pub('work', 'cadastraai', `${s.id}-${k}`)), `${s.id}-${k}`);
  for (const s of m.cadastraai.uavid.samples)
    for (const k of ['image.webp', 'gt.png', 'e1.png', 'e4.png'])
      assert.ok(fs.existsSync(pub('work', 'cadastraai', `${s.id}-${k}`)), `${s.id}-${k}`);
  for (const t of m.depth_wizard.tiles)
    for (const k of ['rgb.webp', 'lidar.webp', 'pred.webp', 'abserr.webp', 'heights.bin'])
      assert.ok(fs.existsSync(pub('work', 'depth-wizard', `${t.id}-${k}`)), `${t.id}-${k}`);
});

test('height grids decode to plausible above-ground heights', () => {
  const m = json('data', 'vision-manifest.json');
  for (const t of m.depth_wizard.tiles) {
    const b = fs.readFileSync(pub('work', 'depth-wizard', `${t.id}-heights.bin`));
    const u = new Uint16Array(b.buffer, b.byteOffset, b.byteLength / 2);
    const g = u[0];
    assert.equal(u[1], g);
    assert.equal(u.length, 2 + 2 * g * g);
    const max = (off) => Math.max(...Array.from(u.subarray(off, off + g * g)).filter((v) => v !== 65535)) / 100;
    // block means can only be lower than the per-pixel maxima the manifest records
    assert.ok(max(2) <= t.max_height_lidar_m + 0.01, `${t.id} truth`);
    assert.ok(max(2 + g * g) <= t.max_height_pred_m + 0.01, `${t.id} pred`);
  }
});

test('site facts match the extracted data where both exist', () => {
  const src = fs.readFileSync(path.join(ROOT, 'data', 'facts.ts'), 'utf8');
  const g = json('data', 'dronecore', 'gnss.json');
  for (const r of g.euroc.runs) assert.ok(src.includes(`ate_rmse_m: ${r.ate_rmse_m}`), `EuRoC ${r.sequence}`);
  const tests = json('data', 'dronecore', 'tests.json');
  assert.ok(src.includes(`passed: ${tests.passed}`), 'test count');
  // the homepage GNSS chapter's trial: the figures in facts.ts are the ones the extracted trace gives
  const t = g.sitl_leg_doc45.trials[0];
  const at = (re) => t.guard.find(([, s]) => re.test(s))[0];
  const fig = {
    mapFixes: t.map_fixes,
    marginM: Number(t.land_request.match(/past ([\d.]+) m/)[1]),
    landRequestS: Math.round(at(/^LAND_REQUEST/) - at(/^LOCKED/)),
    touchdownM: Number(t.touchdown_from_start_m.toFixed(1)),
    sigma3MaxM: Number(t.sigma3_max_m.toFixed(1)),
  };
  for (const [k, v] of Object.entries(fig)) assert.ok(src.includes(`${k}: ${v}`), `GNSS homepage trial ${k} = ${v}`);
  assert.equal(t.inside_3sigma_before_land_request, 1, 'error inside 3σ on every row before the land request');
});
