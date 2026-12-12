'use strict';
const icons = {궁궐:'🏯',마을:'🏘️',전망대:'🗼',박물관:'🏛️',공원:'🌳',하천:'💧',산:'⛰️',바다:'🌊',해안:'🌊',사찰:'🏯',섬:'🏝️',누각:'🏯',고택:'🏡',호수:'💧',기념관:'🏛️'};
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
async function start() {
  try {
    let data;
    if (location.protocol === 'file:') {
      data = JSON.parse(document.querySelector('#places-data').textContent);
    } else {
      const response = await fetch('./data/places.json');
      if (!response.ok) throw new Error('Data unavailable');
      data = await response.json();
    }
    if (!Array.isArray(data.regions) || !data.regions.length || !Array.isArray(data.places)) throw new Error('Invalid data');
    const buttons = new Map();
    let selectedRegion = data.regions[0];
    let indoorOnly = false;
    const allButton = document.querySelector('#filter-all');
    const indoorButton = document.querySelector('#filter-indoor');
    function selectRegion(region) {
      selectedRegion = region;
      allButton.setAttribute('aria-pressed', String(!indoorOnly));
      indoorButton.setAttribute('aria-pressed', String(indoorOnly));
      buttons.forEach((button, name) => {
        const count = data.places.filter(place => place.region === name && (!indoorOnly || place.indoor === true)).length;
        button.querySelector('small').textContent = indoorOnly ? String(count) : (count ? String(count) : '준비 중');
      });
      buttons.forEach((button, name) => button.setAttribute('aria-pressed', String(name === region)));
      const places = data.places.filter(place => place.region === region && (!indoorOnly || place.indoor === true));
      document.querySelector('#result-title').textContent = `${region}, 이런 곳 어때요?`;
      document.querySelector('#result-count').textContent = `${places.length}곳의 ${indoorOnly ? '실내 여행지' : '여행지'}`;
      document.querySelector('#empty').hidden = places.length > 0;
      if (!places.length) {
        document.querySelector('#empty h3').textContent = indoorOnly
          ? `${region}에 등록된 실내 여행지가 없어요`
          : `${region} 여행지를 준비하고 있어요`;
        document.querySelector('#empty p').textContent = indoorOnly
          ? '전체를 선택하거나 다른 지역의 실내 장소를 둘러보세요.'
          : '곧 새로운 장소로 만나요. 그동안 다른 지역의 명소를 둘러보세요.';
      }
      const cards = places.map(place => {
        const card = element('article', 'card');
        const top = element('div', 'card-top');
        const icon = element('span', 'place-icon', icons[place.kind] || '📍');
        icon.setAttribute('aria-hidden', 'true');
        top.append(icon, element('span', 'badge', place.kind));
        card.append(top, element('h4', '', place.name), element('p', '', place.desc));
        const url = new URL(place.source);
        if (['https:', 'http:'].includes(url.protocol)) {
          const link = element('a', 'source-link', '참고 사이트 보기');
          link.href = url.href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.setAttribute('aria-label', `${place.name} 참고 사이트 보기 (새 탭)`);
          card.append(link);
        }
        return card;
      });
      document.querySelector('#places').replaceChildren(...cards);
    }
    data.regions.forEach(region => {
      const count = data.places.filter(place => place.region === region).length;
      const button = element('button', 'region-button', region);
      button.type = 'button';
      button.append(element('small', '', count ? String(count) : '준비 중'));
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => selectRegion(region));
      buttons.set(region, button);
      document.querySelector('#regions').append(button);
    });
    allButton.addEventListener('click', () => {
      indoorOnly = false;
      selectRegion(selectedRegion);
    });
    indoorButton.addEventListener('click', () => {
      indoorOnly = true;
      selectRegion(selectedRegion);
    });
    allButton.disabled = false;
    indoorButton.disabled = false;
    selectRegion(selectedRegion);
  } catch (error) {
    document.querySelector('#error').hidden = false;
    document.querySelector('#result-title').textContent = '여행지를 불러오지 못했어요';
  }
}
start();
