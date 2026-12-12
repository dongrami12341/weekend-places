const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/places.json'), 'utf8'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const embedded = JSON.parse(html.match(/<script id="places-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

// Minimal DOM for testing the app's region/filter state transitions without dependencies.
class Element {
  constructor(tag = '') {
    this.tag = tag;
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.textContent = '';
    this.hidden = true;
    this.disabled = true;
  }
  get childNodes() { return this.children; }
  append(...nodes) { for (const node of nodes) { node.parent = this; this.children.push(node); } }
  remove() { this.parent.children = this.parent.children.filter(node => node !== this); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, handler) { this.listeners[name] = handler; }
  querySelector(tag) { return this.children.find(node => node.tag === tag); }
  click() { this.listeners.click(); }
}
async function mount(protocol, input = data) {
  const nodes = new Map();
  const get = selector => {
    if (!nodes.has(selector)) nodes.set(selector, new Element());
    return nodes.get(selector);
  };
  get('#places-data').textContent = JSON.stringify(protocol === 'file:' && input === data ? embedded : input);
  let fetched = false;
  await vm.runInNewContext(app, {
    document: { createElement: tag => new Element(tag), createTextNode: text => Object.assign(new Element("#text"), { textContent: text }), querySelector: get },
    location: { protocol }, URL,
    fetch: async () => { fetched = true; return { ok: true, json: async () => input }; },
  });
  return {
    get, fetched,
    region: name => get('#regions').children.find(node => node.textContent === name),
    cards: () => get('#places').children,
    names: () => get('#places').children.map(card => card.querySelector('h4').textContent),
  };
}

test('Every place has a boolean indoor flag and the embedded data matches', () => {
  assert.deepEqual(embedded, data);
  assert.equal(data.places.length, 43);
  assert.ok(data.places.every(place => typeof place.indoor === 'boolean'));
  assert.deepEqual(data.places.filter(place => place.indoor).map(place => place.name),
    ['국립중앙박물관', '복천박물관', '국립경주박물관']);
});

for (const protocol of ['https:', 'file:']) {
  test(`${protocol} filters the selected region, preserves selection and restores all places`, async () => {
    const view = await mount(protocol);
    assert.equal(view.fetched, protocol === 'https:');
    assert.equal(view.get('#filter-indoor').disabled, false);
    assert.equal(view.names().length, 10);
    view.get('#filter-indoor').click();
    assert.deepEqual(view.names(), ['국립중앙박물관']);
    assert.equal(view.get('#filter-indoor').attributes['aria-pressed'], 'true');
    assert.equal(view.get('#filter-all').attributes['aria-pressed'], 'false');
    view.region('부산').click();
    assert.deepEqual(view.names(), ['복천박물관']);
    view.region('제주').click();
    assert.deepEqual(view.names(), []);
    assert.equal(view.get('#empty').hidden, false);
    assert.match(view.get('#empty h3').textContent, /등록된 실내 여행지가 없어요/);
    assert.equal(view.get('#result-count').textContent, '0곳의 실내 여행지');
    assert.equal(view.region('제주').querySelector('small').textContent, '0');
    view.get('#filter-all').click();
    assert.equal(view.names().length, 3);
    assert.equal(view.get('#empty').hidden, true);
    assert.equal(view.region('제주').attributes['aria-pressed'], 'true');
    assert.equal(view.get('#filter-all').attributes['aria-pressed'], 'true');
    for (const region of data.regions) {
      view.region(region).click();
      assert.equal(view.names().length, data.places.filter(place => place.region === region).length);
      view.get('#filter-indoor').click();
      const expected = data.places.filter(place => place.region === region && place.indoor);
      assert.deepEqual(view.names(), expected.map(place => place.name));
      view.cards().forEach((card, index) => {
        const media = card.querySelector('figure');
        assert.ok(media);
        assert.equal(media.children[0].querySelector('img').src, expected[index].image);
      });
      assert.equal(view.get('#empty').hidden, expected.length > 0);
      view.get('#filter-all').click();
    }
  });
}

test('Missing or non-boolean indoor values are not treated as indoor', async () => {
  const input = structuredClone(data);
  input.places[0].indoor = 'true';
  delete input.places[1].indoor;
  const view = await mount('https:', input);
  view.get('#filter-indoor').click();
  assert.deepEqual(view.names(), ['국립중앙박물관']);
});
