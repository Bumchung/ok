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
    reason:'코럴베이에서 산책과 수영을 번갈아 하며 여행을 마무리합니다. 비가 오면 세 아이와 함께 키즈센터에 들러 봅니다.',
    caution:'세 아이 모두 키즈센터 이용 연령인 4~15세에 해당합니다. 4살의 보호자 동반 조건과 4인 객실을 예약 전에 확인하세요.',
  },
  ritz: {
    name:'리츠칼튼 싼야', short:'리츠칼튼', area:'야룽베이', english:'The Ritz-Carlton Sanya Yalong Bay',
    url:'https://www.ritzcarlton.com/en/hotels/syxrz-the-ritz-carlton-sanya-yalong-bay/overview/', tag:'모래놀이와 산책',
    reason:'야룽베이 해변에서 모래놀이를 하다가 점심에 맞춰 객실로 돌아오는 날에 좋습니다.',
    caution:'기존 4인 공식 견적에는 침실이 둘인 스위트가 나왔습니다. 일반 객실의 정원부터 확인하세요.',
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
    caution:'트립닷컴 오션뷰 2인 조식 상품은 4살은 무료이고 6살과 7살은 별도입니다. 기존 4인 공식 견적은 스위트 기준입니다.',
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
export const preview = gallery.preview;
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
    ${family.breakfast ? `<p class="meal-note">${family.breakfastBasis} 4살은 조식이 무료예요. 6살과 7살은 한 명당 한 끼에 <b>${family.breakfast}위안 (약 ${money(family.breakfast*rate)})</b></p>` : ''}
    <div class="inline-sources">${family.sources.map(([label,url])=>link(url,label+' ↗')).join('')}</div>
  </details>`;
}

// These photos open at the source. The public site does not serve copies.
const facilityLinks = {
  atlantis:[
    ['어린이 풀', 'https://foliday-img.oss-cn-shanghai.aliyuncs.com/atlantis_website/screen/4096/atlantis/sanya/image/Aquaventure-Waterpark/Splashers-a.jpg'],
    ['키즈클럽', 'https://image.fosunholiday.com/cl/image/20260616/6a30bad545fc7265955f6944.jpg'],
    ['터치 풀', 'https://image.fosunholiday.com/cl/image/20220415/62597b024043850d0412949b.jpg'],
    ['파도 풀', 'https://image.fosunholiday.com/cl/image/20261105/6aebe93605908462e462fc10.jpg'],
    ['수중 터널', 'https://image.fosunholiday.com/cl/image/20230408/6431336645fc7249fe5a32f4.jpg'],
  ],
  mandarin:[
    ['비스타 풀', 'https://media.ffycdn.net/eu/mandarin-oriental-hotel-group/2yUduVQsq9K288ZKeHb6.jpg'],
    ['키즈센터', 'https://media.ffycdn.net/eu/mandarin-oriental-hotel-group/45ATWLpnSS7CUtu76eWx.jpg'],
    ['버블 파티', 'https://media.ffycdn.net/eu/mandarin-oriental-hotel-group/jaV8ibnft561xpqwcD12.jpg'],
    ['테니스', 'https://media.ffycdn.net/eu/mandarin-oriental-hotel-group/gY5X8qBbbXXjfAw9pk6X.jpg'],
  ],
  edition:[
    ['꼬마 기차', 'https://oss.gooood.cn/uploads/2017/05/010-The-Sanya-EDITION-PlayLand.jpg'],
    ['범퍼카', 'https://oss.gooood.cn/uploads/2017/05/009-The-Sanya-EDITION-PlayLand-inner-960x640.jpg'],
    ['객실', 'https://oss.gooood.cn/uploads/2017/05/017-The-Sanya-EDITION-Ocean-View-Double-Double-960x719.jpg'],
    ['레스토랑', 'https://oss.gooood.cn/uploads/2017/05/012-The-Sanya-EDITION-Xian-Hai-960x640.jpg'],
  ],
  ritz:[
    ['어린이 풀', 'https://marriott.scene7.com/is/image/marriotts7prod/rcsanya_00070:Classic-Hor?wid=1170&fit=constrain'],
    ['정원 체험', 'https://marriott.scene7.com/is/image/marriotts7prod/rcsanya_00151_conversion:Classic-Hor?wid=1170&fit=constrain'],
    ['물미끄럼틀', 'https://marriott.scene7.com/is/image/marriotts7prod/rcsanya_00071_conversion:Classic-Ver?wid=1170&fit=constrain'],
    ['자전거', 'https://marriott.scene7.com/is/image/marriotts7prod/rcsanya_00069_conversion:Classic-Hor?wid=1170&fit=constrain'],
  ],
  rosewood:[
    ['불춤 공연', 'https://picasso.rosewoodhotelgroup.com/transform/cf75e740-52c4-45d1-baf2-66d691eb4d85/RWSYA_Experiences_Rosewood-Moments_Local-Fire-Show?io=transform:fill,width:1260'],
    ['뷔페', 'https://picasso.rosewoodhotelgroup.com/transform/85e46e71-22c2-4323-b266-6c717708fa5e/RWSYA_3-0_Brand-com_Assets_Restaurant_East-Kitchen_Seaview?io=transform:fill,width:1260'],
    ['수조', 'https://picasso.rosewoodhotelgroup.com/transform/1181830b-8aa4-4fd3-b925-060193d495a8/RWSYA_3-0_Brand-com_Assets_Restaurant_The-Fishmonger_Fish-Tank?io=transform:fill,width:1260'],
  ],
};

function facilityPhotos(key, link) {
  const links = {
    atlantis:[
      ['워터슬라이드', 'https://cnsanya.oss-cn-shanghai.aliyuncs.com/wp-content/uploads/2025/11/2026081308510319.jpg'],
      ['수족관', 'https://www.atlantissanya.com/marine-and-waterpark/the-lost-chambers-aquarium'],
    ],
    mandarin:[['키즈센터와 비스타 풀', hotels.mandarin.url]],
    ritz:[
      ['리츠 키즈','https://www.ritzcarlton.com/en/hotels/syxrz-the-ritz-carlton-sanya-yalong-bay/photos/'],
      ['야외 수영장','https://cnsanya.oss-cn-shanghai.aliyuncs.com/wp-content/uploads/2025/12/2026011609500870-1024x683.webp'],
    ],
    rosewood:[['외관',hotels.rosewood.exterior],['인피니티 풀',hotels.rosewood.pool]],
    edition:[['가족 수영장과 객실','https://www.marriott.com/en-us/hotels/syxeb-the-sanya-edition/photos/']],
  };
  return `<div class="facility-links">
    <div><span>공식 사진</span>${links[key].map(([title,url])=>link(url,title+' ↗')).join('')}</div>
    <div class="facility-photos">${facilityLinks[key].map(([title,url])=>link(url,title+' ↗','data-facility')).join('')}</div>
    ${key==='edition'?'<small>기차부터 레스토랑까지는 2017년 자료입니다. 운영 여부는 호텔에 확인하세요.</small>':''}
  </div>`;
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
      <div class="hotel-images">${photo(key,{thumbs:true})}${facilityPhotos(key,link)}</div>
      <div class="hotel-info"><div class="hotel-summary"><div class="row"><span class="small">${h.area} / ${h.tag}</span>${active===-1 ? '' : `<span class="pill">${active ? '두 번째' : '첫'} 숙소 ${stops[active].nights}박</span>`}</div>
      <h3>${h.name}</h3>
      <dl class="kid-tips"><div><dt>6~7살</dt><dd>${family.older}</dd></div><div><dt>4살</dt><dd>${family.four}</dd></div></dl></div>
      <div class="booking">
      <div class="hotel-cost"><strong>${compareNights}박 비교 기준</strong><span>${options.basis==='official'?'공식가 우선':'조회 최저가'} / 가족당 1실</span>
      ${prices.map((l,i)=>`<div><span>${i?'김윤중 님 가족':'우리 가족'}</span><b>${money(l.amount)}</b></div>`).join('')}
      <small>${[...new Set(prices.map(l=>l.sourceLabel))].map(escape).join(' / ')}${prices.some(l=>l.missingPrice)?' (대체가 포함)':''}${prices[0].notes.some(n=>n.includes('4인 기준 값을'))?' / 3인도 4인 가격 적용':''}<br>4인 요금은 7살과 4살 기준으로 다시 확인하세요.</small></div>
      <div class="inline-sources">${key==='rosewood'?link('https://www.rosewoodhotels.com/en/sanya/overview/gallery','공식 갤러리 ↗'):link(h.url,'호텔 공식 안내 ↗')}${link(maps(h.english),'지도 ↗')}<button data-pin="${key}">주변 보기</button></div>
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

export function renderPlaces(options,base) {
  const stops = segments(options);
  $('#near-hotels').innerHTML = stops.map(({key,name})=>`<button data-near="${key}" aria-pressed="${base===key}">${name} 기준</button>`).join('');
  const list = places.map(p=>({...p,km:distance(coordinates[base],coordinates[p.id])})).sort((a,b)=>a.km-b.km);
  $('#places-title').textContent = `싼야 가족 명소 ${list.length}곳`;
  $('#place-cards').innerHTML = list.map(p=>`<article class="place-card" data-place="${p.id}">
    ${photo(p.id)}
    <button type="button" class="place-open" data-album="${p.id}" aria-haspopup="dialog" aria-label="${p.name} 사진과 방문 팁">
      <strong>${p.short}</strong><span>${p.activity}</span>
    </button>
    <button class="place-distance" data-pin="${p.id}" aria-label="${p.name} 지도에서 보기, 직선거리 ${km(p.km)}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>${km(p.km)}
    </button>
  </article>`).join('');
}
