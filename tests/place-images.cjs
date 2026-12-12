const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
class Node {
  constructor(tag) { this.tag=tag; this.children=[]; this.attributes={}; this.events={}; this.hidden=false; this.textContent=''; }
  querySelector(tag){ return this.children.find(node=>node.tag===tag); }
  get childNodes(){ return this.children; }
  append(...nodes){ for(const n of nodes){n.parent=this;this.children.push(n);} }
  replaceChildren(...nodes){ this.children=[];this.append(...nodes); }
  setAttribute(k,v){this.attributes[k]=v;}
  addEventListener(k,f){this.events[k]=f;}
  remove(){this.parent.children=this.parent.children.filter(n=>n!==this);}
}
const data=JSON.parse(fs.readFileSync('data/places.json','utf8'));
const html=fs.readFileSync('index.html','utf8');
const embedded=html.match(/<script id="places-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
assert.deepEqual(JSON.parse(embedded),data);
const nodes=Object.fromEntries(['#places-data','#regions','#result-title','#result-count','#empty','#empty h3','#places','#error','#filter-all','#filter-indoor','#empty p'].map(k=>[k,new Node('div')]));
nodes['#places-data'].textContent=embedded;nodes['#error'].hidden=true;
const context={document:{createElement:t=>new Node(t),createTextNode:t=>Object.assign(new Node('#text'),{textContent:t}),querySelector:s=>nodes[s]},location:{protocol:'file:'},URL,fetch:()=>{throw Error('file mode must not fetch');}};
vm.runInNewContext(fs.readFileSync('app.js','utf8'),context);
assert.equal(nodes['#error'].hidden,true);
assert.equal(nodes['#regions'].children.length,data.regions.length);
let total=0;
for(const button of nodes['#regions'].children){
 button.events.click();const cards=nodes['#places'].children;total+=cards.length;
 for(const card of cards){assert.equal(card.children[0].tag,'figure');assert.equal(card.children[0].children[0].children[1].tag,'img');}
}
assert.equal(total,data.places.length);
const noImage=context.createPlaceMedia({name:'사진 없음',kind:'공원'});
assert.equal(noImage.children[0].children.length,1);
const bad=context.createPlaceMedia({...data.places[0],image:'missing.jpg'});
const image=bad.children[0].children[1];image.events.load();assert.equal(bad.children[0].children[0].hidden,true);image.events.error();assert.equal(bad.children[0].children.length,1);assert.equal(bad.children[1].hidden,true);
const failed=context.createPlaceMedia({...data.places[0],image:'missing.jpg'});
failed.children[0].children[1].events.error();
assert.equal(failed.children[0].children.length,1);
assert.equal(failed.children[0].children[0].hidden,false);
assert.equal(failed.children[1].hidden,true);
console.log('PASS: embedded data parity, file-mode region rendering, missing and failed image fallbacks');
