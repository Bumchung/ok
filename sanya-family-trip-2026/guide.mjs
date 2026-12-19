import { itineraries } from './travel-content.mjs';
import { createGallery } from './gallery.mjs';
import { families } from './families.mjs';
import { TRIP_HOTELS, stayPlan, calculateBudget } from './budget-core.mjs';
import { coordinates } from './venues.mjs';
import { places } from './places.mjs';

export const hotels = {
  atlantis: {
    name:'아틀란티스 싼야', short:'아틀란티스', area:'하이탕베이', english:'Atlantis Sanya',
    url:'https://www.atlantissanya.com/terms-property', tag:'물놀이와 수족관',
    reason:'아이들 컨디션에 따라 아쿠아벤처 물놀이와 로스트 챔버스 관람 중 하나를 고릅니다.',
    caution:'아틀란티스는 정원 안에서 간이침대 없이 부모와 한 방을 쓰는 11세 이하 아이에게 조식과 두 시설 입장을 무료로 제공합니다.',
  },
  mandarin: {
    name:'만다린 오리엔탈 싼야', short:'만다린 오리엔탈', area:'다둥하이', english:'Mandarin Oriental Sanya',
    url:'https://www.mandarinoriental.com/en/sanya/dadonghai/family', tag:'바닷가에서 쉬는 날',
    reason:'코럴베이에서 산책과 수영을 번갈아 하며 여행을 마무리합니다. 비가 오면 6살 아이와 키즈 센터에 들러 봅니다.',
    caution:'키즈 센터는 4세부터입니다. 2살 아이는 보호자와 따로 쉽니다. 네 명이 한 방에 묵을 수 있는지 예약 전에 물어보세요.',
  },
  ritz: {
    name:'리츠칼튼 싼야', short:'리츠칼튼', area:'야룽베이', english:'The Ritz-Carlton Sanya Yalong Bay',
    url:'https://www.ritzcarlton.com/en/hotels/syxrz-the-ritz-carlton-sanya-yalong-bay/overview/', tag:'모래놀이와 산책',
    reason:'야룽베이 해변에서 모래놀이를 하다가 점심에 맞춰 객실로 돌아오는 날에 좋습니다.',
    caution:'공식 사이트에서 4인 조건으로 조회했을 때는 침실이 둘인 스위트가 나왔습니다. 일반 객실의 정원부터 확인하세요.',
  },
  rosewood: {
    name:'로즈우드 싼야', short:'로즈우드', area:'하이탕베이', english:'Rosewood Sanya',
    exterior:'https://picasso.rosewoodhotelgroup.com/transform/18ed5b23-e92c-405e-a489-1d51751f8943/RWSYA_3-0_Brand-com_Assets_Facilities_Exterior_3?io=transform:fill,width:1440', pool:'https://picasso.rosewoodhotelgroup.com/transform/b9c91fed-2cc5-48e6-9055-90101d07d03e/RWSYA_3-0_Brand-com_Assets_Pool_Infinity-Pool_1?io=transform:fill,width:1440',
    url:'https://www.rosewoodhotels.com/en/sanya', tag:'바다 전망과 휴식',
    reason:'바다가 보이는 트윈룸을 기준으로 비교했습니다. 낮잠 시간에는 어른들도 방에서 쉬기 좋은 선택입니다.',
    caution:'검색 목록의 트윈룸 요금입니다. 아이들의 조식 비용과 결제 직전의 최종 금액을 확인하세요.',
  },
  edition: {
    name:'싼야 에디션', short:'에디션', area:'하이탕베이', english:'The Sanya EDITION',
    url:'https://www.marriott.com/en-us/hotels/syxeb-the-sanya-edition/overview/', tag:'하이탕베이에서 연박',
    reason:'아틀란티스와 가까워 호텔을 옮기는 날 이동을 줄이기 좋습니다. 하이탕베이에서 더 쉬고 싶을 때 고릅니다.',
    caution:'트립닷컴에서 조회한 오션뷰 객실은 6살 아이 조식이 별도입니다. 공식 4인 요금은 다른 객실인 스위트 기준입니다.',
  },
};
export const $ = selector => document.querySelector(selector);
export const escape = value => String(value ?? '').replaceAll('\u00b7', ',').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch]);
export const money = value => `${Math.round(value).toLocaleString('ko-KR')}원`;
export const maps = name => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(name);
export function distance([lat,lng], [lat2,lng2]) {
  const rad = Math.PI / 180;
  return 12742 * Math.asin(Math.sqrt(Math.sin((lat2-lat)*rad/2)**2 +
    Math.cos(lat*rad)*Math.cos(lat2*rad)*Math.sin((lng2-lng)*rad/2)**2));
}
export const km = d => d < 0.1 ? '같은 구역' : `${d.toFixed(1)}km`;
export const dates = ['12/27','12/28','12/29','12/30','12/31','1/1'];
export const weekdays = ['일','월','화','수','목','금'];
export function segments(options) {
  let i = options.route === 'HK' ? 1 : 0;
  return stayPlan(options).map(({key,nights}) => {
    const from = i;
    i += nights;
    return {key, nights, arrive:itineraries[options.route][from].date, leave:itineraries[options.route][i].date, date:`${dates[from]} – ${dates[i]}`, name:hotels[key].short};
  });
}

const gallery = createGallery({ $, escape, hotels, places });
export const photo = gallery.photo;
export const mountPhotos = gallery.mount;

const swot = [
  ['strength','S','강점'], ['weakness','W','약점'],
  ['opportunity','O','기회'], ['threat','T','위협'],
];
function familyReview(family, open, link, rate) {
  return `<details class="family-review" ${open?'open':''}>
    <summary><span class="pill">SWOT</span>${family.headline}</summary>
    <div class="swot-grid">${swot.map(([key,letter,label])=>`<div>
      <strong><b>${letter}</b>${label}</strong><p>${family[key]}</p>
    </div>`).join('')}</div>
    ${family.breakfast ? `<p class="meal-note">6살 조식 별도 결제 시 1인 1회 <b>${family.breakfast}위안 (약 ${money(family.breakfast*rate)})</b></p>` : ''}
    <div class="inline-sources">${family.sources.map(([label,url])=>link(url,label+' ↗')).join('')}</div>
  </details>`;
}

export function renderHotels(data,options,link) {
  const stops = segments(options);
  const compareNights = options.route === 'HK' ? 4 : 5;
  const cards = $('#hotel-cards');
  const opened = new Set([...cards.querySelectorAll('.family-review[open]')].map(el=>el.closest('article').dataset.hotel));
  cards.innerHTML = TRIP_HOTELS.map(key => {
    const h = hotels[key], family = families[key];
    const active = stops.findIndex(s => s.key === key);
    const comparison = calculateBudget(data,{...options, hotel:key, secondHotel:null});
    const prices = ['P1','P2'].map(party => comparison.families[party].lines.find(l=>l.id==='sanya-hotel'));
    return `<article class="hotel-card" data-hotel="${key}">
      <div class="hotel-images">${photo(key,{thumbs:true})}</div>
      <div class="hotel-info"><div class="hotel-summary"><div class="row"><span class="small">${h.area} / ${h.tag}</span>${active===-1 ? '' : `<span class="pill">${active ? '두 번째' : '첫'} 숙소 ${stops[active].nights}박</span>`}</div>
      <h3>${h.name}</h3>
      <dl class="kid-tips"><div><dt>6살</dt><dd>${family.six}</dd></div><div><dt>2살</dt><dd>${family.two}</dd></div></dl></div>
      <div class="booking">
      <div class="hotel-cost"><strong>${compareNights}박 비교 기준</strong><span>${options.basis==='official'?'공식가 우선':'조회 최저가'} / 가족당 1실</span>
      ${prices.map((l,i)=>`<div><span>${i?'김윤중 님 가족':'우리 가족'}</span><b>${money(l.amount)}</b></div>`).join('')}
      <small>${[...new Set(prices.map(l=>l.sourceLabel))].map(escape).join(' / ')}${prices.some(l=>l.missingPrice)?' (대체가 포함)':''}${prices[0].notes.some(n=>n.includes('4인 기준 값을'))?' / 3인도 4인 가격 적용':''}</small></div>
      <div class="inline-sources">${key==='rosewood'?link(h.exterior,'호텔 전경 바로 보기 ↗')+link(h.pool,'수영장 사진 ↗')+link('https://www.rosewoodhotels.com/en/sanya/overview/gallery','공식 갤러리 ↗'):link(h.url,'호텔 공식 안내 ↗')}${link(maps(h.english),'지도 ↗')}<button data-pin="${key}">주변 보기</button></div>
      <div class="choose">${[0,1].map(i=>`<button data-pick="${key}" data-slot="${i}" aria-pressed="${active===i}">${active===i?'✓ ':''}${i?'두 번째':'첫'} 숙소</button>`).join('')}</div></div>
      </div>
      ${familyReview(family,opened.has(key),link,data.fx.rates.CNY)}
    </article>`;
  }).join('');
  gallery.restoreThumbnails();
  const toggle = $('#all-reviews');
  const allOpen = () => !cards.querySelector('.family-review:not([open])');
  const updateLabel = () => { toggle.textContent = allOpen() ? 'SWOT 모두 접기' : 'SWOT 모두 보기'; };
  const reviews = cards.querySelectorAll('.family-review');
  reviews.forEach(review=>review.ontoggle=updateLabel);
  toggle.onclick = () => {
    const open = !allOpen();
    reviews.forEach(review=>review.open=open);
    updateLabel();
  };
  updateLabel();
}

export function renderPlaces(options,base,link) {
  const stops = segments(options);
  $('#near-hotels').innerHTML = stops.map(({key,name})=>`<button data-near="${key}" aria-pressed="${base===key}">${name} 기준</button>`).join('');
  const list = places.map(p=>({...p,km:distance(coordinates[base],coordinates[p.id])})).sort((a,b)=>a.km-b.km);
  $('#places-title').textContent = `싼야 가족 명소 ${list.length}곳`;
  $('#place-cards').innerHTML = list.map((p,i)=>`<article class="place-card" data-place="${p.id}" ${i>=4?'hidden':''}>${photo(p.id)}
    <div class="row"><h3>${p.name}</h3><span class="small">${km(p.km)}</span></div>
    <p class="place-conclusion"><strong>${p.conclusion}</strong></p><p class="small">${p.body}</p>
    <div class="inline-sources">${link(p.sourceUrl, p.sourceLabel)}${link(p.mapUrl,'Google Maps ↗')}<button data-pin="${p.id}">위치 보기</button></div></article>`).join('');
  const button = $('#more-places');
  button.textContent = `명소 ${list.length - 4}곳 더 보기`;
  button.onclick = () => {
    const expand = !!$('#place-cards .place-card[hidden]');
    document.querySelectorAll('.place-card').forEach((card,i)=> { card.hidden = i>=4 && !expand; });
    button.textContent = expand?'접기':`명소 ${list.length - 4}곳 더 보기`;
    if (!expand) $('#places').scrollIntoView();
  };
}
