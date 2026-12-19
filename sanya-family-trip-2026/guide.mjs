import { TRIP_HOTELS, stayPlan, calculateBudget } from './budget-core.mjs';
import { coordinates } from './venues.mjs';
import { places } from './places.mjs';

export const hotels = {
  atlantis: {
    name:'아틀란티스 싼야', short:'아틀란티스', area:'하이탕베이', english:'Atlantis Sanya',
    url:'https://www.atlantissanya.com/terms-property', tag:'물놀이와 수족관',
    reason:'아이들 컨디션에 따라 아쿠아벤처 물놀이와 로스트 챔버스 관람 중 하나를 고릅니다.',
    caution:'부모와 침대를 같이 쓰는 아이들의 조식과 입장권은 객실 정원에 따라 달라집니다. 짧게 묵어도 같은 혜택인지 확인하세요.',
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
    return {key, nights, date:`${dates[from]} – ${dates[i]}`, name:hotels[key].short};
  });
}

let photos = [];
export function photo(id, index = 0, eager = false) {
  const group = photos.filter(p => p.group === id);
  if(id==='atlantis')group.push(photos.find(p=>p.group==='lost-chambers'));
  const p = group[index] || group[0];
  if (!p) return '';
  return `<button type="button" class="photo" data-photo="${p.index}" aria-label="${escape(p.alt)} 크게 보기">
    ${id==='rosewood'?'<span class="photo-caption">로즈우드 인근 하이탕베이</span>':''}<img src="${escape(p.src)}" alt="${escape(p.alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
    ${group.length > 1 ? `<span class="image-count"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="3" width="12" height="11" rx="2"/><path d="M2 7v10h12"/></svg>${group.length}</span>` : ''}
  </button>`;
}

export function mountPhotos(records, link) {
  photos = records.map((p,index) => ({...p, index, group:p.id.replace(/-\d+$/,''),src:'photos/'+p.file}));
  const exterior = photos.splice(photos.findIndex(p=>p.group==='lost-chambers'),1)[0];
  photos.splice(1,0,exterior);
  photos.forEach((p,i)=>p.index=i);
  const viewer = $('#viewer');
  let current;
  function open(index) {
    current = index;
    const p = photos[current];
    $('#picture-title').textContent = p.alt;
    $('#picture').innerHTML = `<img src="${escape(p.src)}" alt="${escape(p.alt)}"><div>${p.group==='rosewood'?link(hotels.rosewood.exterior,'호텔 전경 열기 ↗')+' ':''}${link(p.source, p.author || '사진 출처')} ${link(p.licenseUrl, p.license || '')}</div>`;
    $('#page-number').textContent = `${index+1} / ${photos.length}`;
    if (!viewer.open) viewer.showModal();
  }
  const change = step => open((current + step + photos.length) % photos.length);
  $('#prev').onclick = () => change(-1);
  $('#next').onclick = () => change(1);
  viewer.onkeydown = e => { if (e.key === 'ArrowLeft') change(-1); if (e.key === 'ArrowRight') change(1); };
  let touch;
  viewer.ontouchstart = e => { touch = e.touches[0].clientX; };
  viewer.ontouchend = e => {
    const dx = e.changedTouches[0].clientX - touch;
    if (Math.abs(dx)>55) change(dx<0 ? 1 : -1);
  };
  document.addEventListener('click', e => {
    const button = e.target.closest('[data-photo]');
    if (button) open(Number(button.dataset.photo));
    if (e.target.matches('.dismiss,dialog')) e.target.closest('dialog').close();
  });
  $('#photo-credits').innerHTML = `<details><summary>사진 출처와 이용 조건 (${photos.length}장)</summary><p>일부 사진은 웹에 맞춰 크기와 파일 형식을 바꿨습니다.</p><ol>${photos.map(p =>
    `<li>${link(p.source,p.alt)} / ${escape(p.author)} ${link(p.original,'원본')} ${link(p.licenseUrl,p.license || '')}</li>`).join('')}</ol></details>`;
}

export function renderHotels(data,options,link) {
  const stops = segments(options);
  const compareNights = options.route === 'HK' ? 4 : 5;
  $('#hotel-cards').innerHTML = TRIP_HOTELS.map(key => {
    const h = hotels[key];
    const active = stops.findIndex(s => s.key === key);
    const comparison = calculateBudget(data,{...options, hotel:key, secondHotel:null});
    const prices = ['P1','P2'].map(party => comparison.families[party].lines.find(l=>l.id==='sanya-hotel'));
    return `<article class="hotel-card" data-hotel="${key}">
      <div>${photo(key)}</div>
      <div class="hotel-info"><div class="row"><span class="small">${h.area} / ${h.tag}</span>${active===-1 ? '' : `<span class="pill">${active ? '두 번째' : '첫'} 숙소 ${stops[active].nights}박</span>`}</div>
      <h3>${h.name}</h3><p>${h.reason}</p>
      <div class="hotel-cost"><strong>${compareNights}박 비교 기준</strong><span>${options.basis==='official'?'공식가 우선':'조회 최저가'} / 가족당 1실</span>
      ${prices.map((l,i)=>`<div><span>${i?'김윤중 님 가족':'우리 가족'}</span><b>${money(l.amount)}</b></div>`).join('')}
      <small>${[...new Set(prices.map(l=>l.sourceLabel))].map(escape).join(' / ')}${prices.some(l=>l.missingPrice)?' (대체가 포함)':''}${prices[0].notes.some(n=>n.includes('4인 기준 값을'))?' / 3인도 4인 가격 적용':''}</small></div>
      <p class="small">${h.caution}</p>
      <div class="inline-sources">${key==='rosewood'?link(h.exterior,'호텔 전경 바로 보기 ↗')+link(h.pool,'수영장 사진 ↗')+link('https://www.rosewoodhotels.com/en/sanya/overview/gallery','공식 갤러리 ↗'):link(h.url,'호텔 공식 안내 ↗')}${link(maps(h.english),'지도 ↗')}<button data-pin="${key}">주변 보기</button></div>
      <div class="choose">${[0,1].map(i=>`<button data-pick="${key}" data-slot="${i}" aria-pressed="${active===i}">${active===i?'✓ ':''}${i?'두 번째':'첫'} 숙소</button>`).join('')}</div></div></article>`;
  }).join('');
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
    const expand = !!$('#place-cards [hidden]');
    document.querySelectorAll('.place-card').forEach((card,i)=> { card.hidden = i>=4 && !expand; });
    button.textContent = expand?'접기':`명소 ${list.length - 4}곳 더 보기`;
    if (!expand) $('#places').scrollIntoView();
  };
}
