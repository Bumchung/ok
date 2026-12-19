import { stayPlan } from './budget-core.mjs';
import { itineraries } from './travel-content.mjs';
import { $, dates, escape, hotels, maps } from './guide.mjs';
import { venues } from './venues.mjs';
import { places } from './places.mjs';

const airport = 'Sanya Phoenix International Airport';
const hkAirport = 'Hong Kong International Airport';
const directions = (origin, destination) =>
  'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: 1, origin, destination, travelmode: 'driving' });

// Short outings for the first full day at each resort. Keep the next day open.
const outings = {
  atlantis: ['aquaventure', '물놀이', '아쿠아벤처에서 물놀이', '세 아이의 키를 알려 주고 함께 이용할 수 있는 물놀이 구역을 묻습니다.', '수족관까지 비를 피할 수 있는지 확인하고 어려우면 숙소에서 쉽니다.'],
  mandarin: ['luhuitou', '공원 산책', '루후이터우에서 바다 보기', '4살 아이의 걸음에 맞춰 사슴상까지 걸어 보고 해가 지기 전에 돌아옵니다.', '언덕길 대신 호텔에서 차를 마시며 쉽니다.'],
  ritz: ['yalong-beach', '모래놀이', '야룽베이 해변에서 모래놀이', '모래성을 쌓고 점심 전에 돌아옵니다.', '해변 산책은 미루고 호텔에서 간식을 먹습니다.'],
  rosewood: ['lost-chambers', '수족관', '로스트 챔버스에서 물고기 찾기', '4살 아이가 고른 색깔의 물고기를 6살과 7살이 찾아봅니다.', '수족관까지 비를 피할 수 있는지 확인하고 어려우면 호텔에서 쉽니다.'],
  edition: ['cdf', '하이탕베이', '하이탕베이에서 산책과 쇼핑', '오후에 CDF 면세성에서 한 구역만 둘러봅니다.', '야외 산책을 빼고 매장 한 곳만 들릅니다.'],
};

function dining(key, offset, link) {
  const choices = venues.filter(venue => venue.hotel === key);
  return ['식당', '카페'].map(category => {
    const items = choices.filter(venue => venue.category === category && venue.id !== 'sky-bar');
    if (!items.length) return link(maps(hotels[key].english + ' cafe'), '주변 카페 찾기');
    const venue = items[offset % items.length];
    return link(venue.url, `${category} / ${venue.name}`);
  });
}

function planDay(day, index, options, first, second, link) {
  const hk = options.route === 'HK';
  const arrival = hk ? 1 : 0;
  const move = arrival + first.nights;
  const key = index >= move && second ? second.key : first.key;
  const hotel = hotels[key];
  const offset = index - (index >= move ? move : arrival);
  const disney = options.disneyHotel === 'hollywood' ? 'Disney’s Hollywood Hotel' : 'Disney Explorers Lodge';
  const plan = { ...day, image: key, base: hotel.short, pace: '여유', links: [] };

  if (index < arrival) {
    return {
      ...plan, label: '디즈니', image: 'disney', base: disney, pace: '이동 많음',
      links: [
        link(directions(hkAirport, disney), '공항 → 호텔'),
        link(directions(disney, 'Hong Kong Disneyland Park'), '호텔 → 디즈니랜드'),
        link(maps(disney + ' restaurant'), '호텔 식당 찾기'),
      ],
      plans: ['세 아이가 함께 탈 수 있는 놀이기구를 먼저 고릅니다.', '실내 공연 시간을 먼저 보고 동선을 줄입니다.', '공원에서 저녁을 먹지 않고 숙소로 돌아옵니다.'],
    };
  }

  if (index === arrival) {
    plan.label = '싼야 도착';
    plan.pace = '이동 많음';
    if (hk) plan.links.push(link(directions(disney, hkAirport), '호텔 → 홍콩공항'));
    plan.links.push(link(directions(airport, hotel.english), '싼야공항 → 호텔'));
    plan.plans = [
      `${hotel.short}에 짐을 풀고 호텔 안에서 식사합니다.`,
      '한 사람이 차를 기다리는 동안 아이들은 실내에서 쉽니다.',
      '저녁 약속을 미루고 가족별로 식사합니다.',
    ];
  } else if (index === 5) {
    plan.label = '귀국';
    plan.pace = '이동 많음';
    plan.links.push(link(directions(hotel.english, airport), '호텔 → 싼야공항'));
    plan.plans = ['아침에 차량과 짐 개수를 확인합니다.', '도로 상황을 보고 공항으로 일찍 출발합니다.', '한 명이 아이들을 돌보는 동안 나머지 어른들이 짐을 맡깁니다.'];
    plan.links.push(link(maps(airport + ' restaurants'), '공항 식당 찾기'));
    return plan;
  } else if (index === move && second) {
    const from = hotels[first.key];
    plan.label = '호텔 이동';
    plan.title = `${from.short} → ${hotel.short}`;
    plan.pace = '이동 후 휴식';
    plan.events = [
      { time: '아침', text: `${hotel.short}에 이른 입실과 짐 보관 가능 여부를 묻습니다.` },
      { time: '오전', text: `${from.short}에서 체크아웃합니다. 차 안에서 쓸 아이들 가방은 따로 챙깁니다.` },
      { time: '점심', text: '새 숙소에 짐을 맡기고 호텔 안에서 식사합니다.' },
      { time: '입실 뒤', text: '아이들이 쉴 방부터 짐을 풀고 저녁까지 숙소에서 쉽니다.' },
    ];
    plan.rest = '13:00~15:00에는 세 아이가 쉽니다. 입실이 늦어지면 호텔에 아이들과 조용히 쉴 곳을 묻습니다.';
    plan.note = '전날 차량을 예약할 때 일곱 명이 탈 수 있는지, 짐을 실을 공간과 아이용 카시트가 있는지 묻습니다.';
    plan.links.push(link(directions(from.english, hotel.english), '두 호텔 길찾기'));
    plan.plans = ['한 객실이라도 먼저 쓸 수 있게 요청합니다.', '숙소 입구에서 바로 차를 타고 관광 없이 이동합니다.', '늦게 체크아웃할 수 있으면 첫 숙소에서 쉬었다가 이동합니다.'];
  } else if (offset === 1 && index !== 4) {
    const [id, label, title, choice, rainy] = outings[key];
    const place = places.find(item => item.id === id);
    const afternoon = ['luhuitou', 'lost-chambers', 'cdf'].includes(id);
    plan.label = label;
    plan.title = title;
    plan.image = id;
    plan.pace = '외출 한 번';
    plan.events = [
      { time: '오전', text: afternoon ? '아침을 먹고 숙소에서 천천히 산책합니다.' : `${place.name}에서 짧게 놉니다.` },
      { time: '12:00', text: '호텔에서 점심을 먹고 객실로 돌아갑니다.' },
      { time: '15:30', text: afternoon ? `${place.name} 방문을 준비합니다.` : '물놀이 짐을 말리고 아이들과 간식을 먹습니다.' },
      { time: '18:00', text: '두 가족이 숙소에서 저녁을 먹습니다.' },
    ];
    plan.note = '출발 전에 운영시간과 아이 동반 조건, 입장료를 확인합니다.';
    const destination = new URL(place.mapUrl).searchParams.get('query');
    plan.links.push(link(directions(hotel.english, destination), '호텔 → 명소'), link(place.sourceUrl, '명소 안내'));
    plan.plans = [choice, rainy, '지친 아이는 보호자와 숙소에서 쉬고 다른 아이들은 남은 어른들과 일정을 이어갑니다.'];
  } else {
    plan.label = '호텔 휴식';
    plan.title = `${hotel.short}에서 느긋하게 보내는 하루`;
    plan.plans = ['오전에는 숙소에서 산책하고 오후에는 가족사진을 찍습니다.', '실내에서 아이들이 좋아한 사진을 함께 고릅니다.', '오후 일정을 비우고 아이마다 원하는 만큼 쉽니다.'];
    plan.links.push(link(maps(hotel.english), '호텔 지도'));
  }

  // A one-night second stay can put check-in and the gala on the same day.
  if (index === 4) {
    const dinner = options.gala
      ? `${hotel.short}의 갈라 디너 시작 시각과 아동 요금을 확인한 뒤 참석합니다.`
      : `${hotel.short}에 갈라 디너 의무 여부를 묻고 일반 저녁 식사를 예약합니다.`;
    if (index !== move) {
      plan.label = '마지막 밤';
      plan.title = `${hotel.short}에서 보내는 마지막 밤`;
      plan.plans[0] = '점심 전에 귀국 짐을 챙기고 오후에 가족사진을 남깁니다.';
    }
    plan.events = [...plan.events.filter(event => event.time !== '저녁'), { time: '저녁', text: dinner }];
    const galaNote = '갈라 디너 참석 의무와 요금은 미확정입니다. 아이들의 평소 취침 시간에 맞춰 마칩니다.';
    plan.note = index === move ? plan.note + ' ' + galaNote : galaNote;
  }
  plan.links.push(...dining(key, offset, link));
  return plan;
}

export function renderDays(options, dayIndex, { photo, link, sourceLinks }) {
  const [first, second] = stayPlan(options);
  const days = itineraries[options.route].map((day, i) => planDay(day, i, options, first, second, link));
  const selected = days[dayIndex] ? Number(dayIndex) : 0;
  const tabs = $('#day-tabs');
  const focused = tabs.contains(document.activeElement);
  tabs.innerHTML = days.map((day, i) => {
    return `<button type="button" data-day="${i}" aria-pressed="${i === selected}" aria-controls="trip-day-${i}">
      <b>${dates[i]} ${day.weekday}</b><span>${day.label}</span></button>`;
  }).join('');
  $('#itinerary-days').innerHTML = days.map((day, i) => `
    <article class="day-card" id="trip-day-${i}" aria-labelledby="trip-day-title-${i}" ${i === selected ? '' : 'hidden'}>
      <div class="day-main">
        ${photo(day.image)}
        <div class="day-date">${day.date} ${day.weekday}요일</div>
        <h3 id="trip-day-title-${i}">${escape(day.title)}</h3>
        <p class="day-route">${escape(day.base)} / ${day.pace}</p>
        <div class="inline-sources">${day.links.join('')}${day.image === 'disney' ? '' : `<button type="button" data-pin="${day.image}">지도에서 보기</button>`}</div>
      </div>
      <div class="day-detail">
        <ul>${day.events.map(({ time, text }) => `<li><time>${escape(time)}</time><span>${escape(text)}</span></li>`).join('')}</ul>
        <div class="rest-block"><strong>아이 휴식</strong><br>${escape(day.rest)}</div>
        <p class="day-note">${escape(day.note)}</p>
        ${sourceLinks(day.sourceIds)}
      </div>
      <div class="day-plans">${day.plans.map((text, j) =>
        `<div><strong>${['A 기본 일정', 'B 비가 오면', 'C 아이가 지치면'][j]}</strong><p>${escape(text)}</p></div>`).join('')}</div>
    </article>`).join('');
  if (focused) tabs.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
}
