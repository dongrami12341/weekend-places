'use strict';
const icons = {궁궐:'🏯',마을:'🏘️',전망대:'🗼',박물관:'🏛️',공원:'🌳',하천:'💧',산:'⛰️',바다:'🌊',해안:'🌊',사찰:'🏯',섬:'🏝️',누각:'🏯',고택:'🏡',호수:'💧',기념관:'🏛️'};
function chooseEscape(places, indoorOnly, region, previous, random = Math.random) {
  const pool = places.filter(p => (!indoorOnly || p.indoor === true) && (!region || p.region === region));
  const fresh = pool.filter(p => p !== previous);
  const candidates = fresh.length ? fresh : pool;
  return candidates.length ? candidates[Math.floor(random() * candidates.length)] : null;
}
function escapeMission(place) {
  if (place.indoor) return '마음에 드는 전시 하나를 고르고, 친구에게 소개할 한 문장을 만들어 보기.';
  if (['바다', '해안', '호수', '하천', '섬'].includes(place.kind)) return '물빛을 한 단어로 이름 짓기. “파란색”은 오늘만 금지!';
  if (['궁궐', '사찰', '고택', '누각', '마을'].includes(place.kind)) return '마음에 드는 문이나 지붕 하나를 찾아, 이곳을 배경으로 영화 제목 지어 보기.';
  return '눈에 들어온 풍경 하나에 제목 붙이기. 오늘의 사진 한 장은 그 제목으로 저장!';
}
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
// Keep the media area stable even when a remote image is missing or fails.
function createPlaceMedia(place) {
  const figure = element('figure', 'place-media');
  const frame = element('div', 'place-image-frame');
  const fallback = element('div', 'place-image-fallback');
  const icon = element('span', '', icons[place.kind] || '📍');
  icon.setAttribute('aria-hidden', 'true');
  const message = element('span', '', '사진을 준비하고 있어요');
  fallback.append(icon, message);
  frame.append(fallback);
  figure.append(frame);
  if (!place.image) return figure;

  const image = element('img', 'place-image');
  image.alt = place.imageAlt || `${place.name} 대표 사진`;
  image.width = 800;
  image.height = 500;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  const caption = element('figcaption', 'image-credit');
  if (place.imageType === 'illustration') {
    caption.textContent = '장소 분위기를 담은 임시 그림';
  } else if (place.imageCredit) {
    const credit = place.imageCredit;
    const source = element('a', '', `사진: ${credit.author}`);
    source.href = credit.source;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    const license = element('a', '', credit.license);
    license.href = credit.licenseUrl;
    license.target = '_blank';
    license.rel = 'noopener noreferrer';
    caption.append(source, document.createTextNode(' · '), license,
      document.createTextNode(' · 화면에 맞게 잘라 표시'));
  }
  image.addEventListener('load', () => { fallback.hidden = true; });
  image.addEventListener('error', () => {
    image.remove();
    fallback.hidden = false;
    message.textContent = '사진을 불러오지 못했어요';
    caption.hidden = true;
  }, { once: true });
  image.src = place.image;
  frame.append(image);
  if (caption.childNodes.length) figure.append(caption);
  return figure;
}
async function start() {
  try {
    let data;
    if (location.protocol === 'file:') {
      data = JSON.parse(document.querySelector('#places-data').textContent);
    } else {
      const response = await fetch('./data/places.json?v=lab7');
      if (!response.ok) throw new Error('Data unavailable');
      data = await response.json();
    }
    if (!Array.isArray(data.regions) || !data.regions.length || !Array.isArray(data.places)) throw new Error('Invalid data');
    const buttons = new Map();
    let selectedRegion = data.regions[0];
    let indoorOnly = false;
    let lastDraw = null;
    const drawAnywhere = document.querySelector('#draw-anywhere');
    const drawRegion = document.querySelector('#draw-region');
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
        card.append(createPlaceMedia(place), top, element('h4', '', place.name), element('p', '', place.desc));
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
      if (drawAnywhere && drawRegion) {
        drawAnywhere.disabled = !data.places.some(p => !indoorOnly || p.indoor === true);
        drawRegion.disabled = places.length === 0;
        drawRegion.textContent = `${region === '경상북도 경주시' ? '경주' : region}에서 뽑기`;
        document.querySelector('#draw-hint').textContent = indoorOnly
          ? '☂ 실내 모드 ON · 비를 피할 장소 중에서 뽑아요.'
          : '다섯 지역 어디든 OK. 같은 장소는 연속으로 뽑지 않아요.';
      }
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
    if (drawAnywhere && drawRegion) {
      function draw(region) {
        const place = chooseEscape(data.places, indoorOnly, region, lastDraw);
        if (!place) return;
        lastDraw = place;
        selectRegion(place.region);
        const result = document.querySelector('#escape-result');
        const mission = element('div', 'escape-mission');
        mission.append(element('strong', '', '오늘의 미션'), element('p', '', escapeMission(place)));
        const link = element('a', 'escape-detail', '이 장소 자세히 보기 ↗');
        link.href = place.source;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        result.replaceChildren(element('span', 'ticket-label', `주말 탈출권 · ${place.region}`),
          element('span', 'ticket-dice', icons[place.kind] || '📍'), element('h4', '', place.name),
          element('p', '', place.desc), mission, link, element('span', 'ticket-stamp', '발권 완료 · 월요일 전 귀환'));
      }
      drawAnywhere.addEventListener('click', () => draw(null));
      drawRegion.addEventListener('click', () => draw(selectedRegion));
    }
    allButton.disabled = false;
    indoorButton.disabled = false;
    selectRegion(selectedRegion);
  } catch (error) {
    document.querySelector('#error').hidden = false;
    document.querySelector('#result-title').textContent = '여행지를 불러오지 못했어요';
  }
}
start();
