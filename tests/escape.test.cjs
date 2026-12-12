const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('app.js', 'utf8');
const ctx = vm.createContext({});
vm.runInContext(source.slice(0, source.indexOf('async function start')), ctx);
const places = JSON.parse(fs.readFileSync('data/places.json', 'utf8')).places;
test('Draw respects region and indoor filters for every selection', () => {
  for (let n = 0; n < 100; n++) {
    const p = ctx.chooseEscape(places, true, '서울', null, () => n / 100);
    assert.equal(p.region, '서울');
    assert.equal(p.indoor, true);
    assert.ok(ctx.escapeMission(p).length > 10);
  }
});
test('Draw avoids the previous destination when alternatives exist', () => {
  let previous = null;
  for (let n = 0; n < 100; n++) {
    const p = ctx.chooseEscape(places, false, null, previous, () => n / 100);
    assert.notEqual(p, previous);
    assert.ok(places.includes(p));
    previous = p;
  }
});
test('Empty pools return null and a single eligible place remains usable', () => {
  assert.equal(ctx.chooseEscape(places, true, '제주', null), null);
  assert.equal(ctx.chooseEscape([], false, null, null), null);
  assert.equal(ctx.chooseEscape([places[0]], false, null, places[0]), places[0]);
});
