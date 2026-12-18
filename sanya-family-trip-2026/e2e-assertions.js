const assert = (condition, message) => { if (!condition) throw new Error(message); };
for (let attempt = 0; attempt < 100 && document.body.dataset.ready !== 'true'; attempt += 1) {
  if (document.body.dataset.ready === 'error') throw new Error(document.querySelector('#load-error').textContent);
  await new Promise((resolve) => setTimeout(resolve, 30));
}
assert(document.body.dataset.ready === 'true', '가격 자료를 읽고 계산기를 준비해야 합니다.');
const total = () => Number(document.querySelector('#grand-total').dataset.amount);
const change = (id, value) => {
  const input = document.getElementById(id);
  if (input.type === 'checkbox') input.checked = value;
  else input.value = value;
  input.dispatchEvent(new Event('change', { bubbles: true }));
};
const route = (value) => {
  const input = document.querySelector(`[name="route"][value="${value}"]`);
  input.checked = true;
  input.dispatchEvent(new Event('change', { bubbles: true }));
};
const verifySum = () => {
  const state = window.sanyaBudget;
  const partyTotals = Object.fromEntries(Object.entries(state.families).map(([key, family]) => [key, family.lines.reduce((sum, line) => sum + line.amount, 0)]));
  assert(partyTotals.P1 === state.families.P1.total && partyTotals.P2 === state.families.P2.total, '항목 합계와 가족 합계가 같아야 합니다.');
  const expected = state.options.view === 'total' ? partyTotals.P1 + partyTotals.P2 : partyTotals[state.options.view];
  assert(total() === expected && Number.isFinite(expected) && expected > 0, '화면 총액과 가족 합계가 같아야 합니다.');
  assert(document.documentElement.scrollWidth <= document.documentElement.clientWidth, '선택한 조건에서도 화면이 가로로 넘치지 않아야 합니다.');
};
document.getElementById('reset-budget').click();
verifySum();
const directTotal = total();
assert(window.sanyaBudget.nights === 5, '직행은 싼야 5박입니다.');
assert(document.getElementById('disney-control').hidden, '직행에서 디즈니 호텔 선택은 숨겨야 합니다.');
route('HK');
verifySum();
assert(total() !== directTotal && window.sanyaBudget.nights === 4, '홍콩을 선택하면 숙박일수와 예산이 바뀌어야 합니다.');
assert(!document.getElementById('disney-control').hidden, '홍콩에서는 디즈니 호텔을 선택할 수 있어야 합니다.');
assert(document.querySelector('[data-line="disney-hotel"]') && document.querySelector('[data-line="disney-tickets"]'), '홍콩 호텔과 입장권 항목이 필요합니다.');
const hkTotal = total();
change('infant', true);
verifySum();
assert(total() !== hkTotal, '유아를 선택하면 항공 예산이 바뀌어야 합니다.');
change('infant', false);
change('disneyHotel', 'hollywood');
verifySum();
const hollywoodTotal = total();
change('disneyHotel', 'explorers');
assert(total() !== hollywoodTotal, '디즈니 호텔을 바꾸면 예산이 바뀌어야 합니다.');
change('hotel', 'ritz');
const cheapest = total();
change('basis', 'official');
verifySum();
assert(total() !== cheapest, '리츠칼튼의 객실과 가격 기준을 바꾸면 예산이 달라야 합니다.');
const p1Room = document.querySelector('[data-room-party="P1"][data-room-item="sanya-hotel"]');
assert(!p1Room.textContent.includes('4인 기준 값을 그대로 씀'), '3인 공식가가 있는 호텔에는 4인 재사용 문구가 없어야 합니다.');
assert(document.querySelector('[data-room-party="P2"] .room-difference')?.textContent.includes('스위트'), '4인 스위트와 3인 일반 객실 가격이 다른 이유를 표시해야 합니다.');
const gapForFourNights = document.getElementById('ritz-room-gap').textContent;
route('DIRECT');
assert(document.getElementById('ritz-room-gap').textContent !== gapForFourNights, '리츠 객실 차액은 경로별 숙박일수의 자료를 따라야 합니다.');
route('HK');
const noGala = total();
change('gala', true);
assert(total() > noGala, '갈라 비용이 추가돼야 합니다.');
change('meals', 'comfortable');
const comfortable = total();
change('meals', 'basic');
assert(total() < comfortable, '식비 수준이 계산에 반영돼야 합니다.');
change('hotel', 'rosewood');
change('breakfast', false);
const breakfastExtra = total();
change('breakfast', true);
assert(total() < breakfastExtra, '조식 포함 가정을 바꾸면 예산이 바뀌어야 합니다.');
change('view', 'P1');
verifySum();
const p1 = total();
change('view', 'P2');
verifySum();
const p2 = total();
change('view', 'total');
assert(total() === p1 + p2, '두 가족 합계는 가족별 합계의 합이어야 합니다.');
document.querySelector('[data-itinerary="HK"]').click();
assert(document.querySelectorAll('.day-card').length === 6 && document.querySelectorAll('.rest-block').length === 6, '홍콩 일정에 6일과 매일 휴식이 필요합니다.');
document.querySelector('[data-itinerary="DIRECT"]').click();
assert(document.querySelectorAll('.day-card').length === 6, '직행 일정은 6일입니다.');
change('price-filter', 'all');
assert(document.querySelectorAll('[data-row-id]').length > 0, '사이트별 가격표가 필요합니다.');
assert(document.getElementById('price-tables').textContent.includes('막힘'), '조회가 막힌 행도 표시해야 합니다.');
for (const group of document.querySelectorAll('[data-price-group]')) {
  const offers = new Set();
  for (const row of group.querySelectorAll('[data-row-id]')) {
    if (!row.dataset.amount) continue;
    const seller = row.dataset.seller.replace(/\s*\(검색 최저 표시\)\s*$/, '').trim().toLowerCase();
    const key = `${seller}|${row.dataset.currency}|${Number(row.dataset.amount)}`;
    assert(!offers.has(key), `같은 조회 항목에 판매처와 금액이 중복됩니다: ${group.dataset.priceGroup} / ${key}`);
    offers.add(key);
  }
}
const placeCards = [...document.querySelectorAll('#place-cards .place-card')];
assert(placeCards.length > 0 && placeCards.length <= 10, '검증한 가족 명소를 최대 10곳 표시해야 합니다.');
assert(document.getElementById('places-title').textContent === `싼야 가족 명소 ${placeCards.length}곳`, '명소 제목의 숫자는 실제 카드 수와 같아야 합니다.');
assert(document.querySelector('.section-nav a[href="#places"]'), '상단 목차에서 가족 명소로 이동할 수 있어야 합니다.');
assert(document.getElementById('itinerary').nextElementSibling.id === 'places', '가족 명소는 날짜별 일정 바로 뒤에 있어야 합니다.');
for (const card of placeCards) {
  assert(card.querySelector('.place-conclusion strong'), '명소마다 아이에게 맞는 이유를 굵은 첫 줄에 씁니다.');
  const links = [...card.querySelectorAll('a')];
  assert(links.length === 2 && links.every((anchor) => anchor.href.startsWith('https://')), '명소마다 출처와 지도 링크가 필요합니다.');
  const map = links.find((anchor) => anchor.href.startsWith('https://www.google.com/maps/search/'));
  assert(map && new URL(map.href).searchParams.get('api') === '1' && new URL(map.href).searchParams.get('query'), '명소 지도 링크는 Google Maps 검색 형식이어야 합니다.');
  assert(!card.querySelector('img'), '명소에는 사진을 게시하지 않습니다.');
}
assert(!document.body.textContent.includes('제공된 현지비 참고 예산') && !document.body.textContent.includes('(시각 미기록)'), '추정 근거와 추정 기준일로 문구를 교체해야 합니다.');
assert(document.getElementById('fx-note').textContent.includes('환율 기준일'), '환율 출처와 환율의 기준 날짜를 표시해야 합니다.');
assert(!document.querySelector('script[src^="https:"]'), '외부 스크립트를 쓰지 않습니다.');
route('DIRECT');
assert(!document.querySelector('[data-line="disney-hotel"]') && !document.querySelector('[data-line="disney-tickets"]'), '직행에서 디즈니 비용을 제거해야 합니다.');
for (const routeKey of ['DIRECT', 'HK']) {
  route(routeKey);
  for (const hotel of document.querySelector('#hotel').options) {
    change('hotel', hotel.value);
    for (const basis of ['lowest', 'official']) {
      change('basis', basis);
      verifySum();
    }
  }
}
document.getElementById('reset-budget').click();
change('price-filter', 'current');
assert(document.documentElement.scrollWidth <= document.documentElement.clientWidth, `가로 넘침: ${document.documentElement.scrollWidth} > ${document.documentElement.clientWidth}`);
verifySum();
window.sanyaAssertionsPassed = true;
