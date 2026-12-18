import { DEFAULT_OPTIONS, calculateBudget, compareRoutes, priceRange, ritzRoomPriceGap } from './budget-core.mjs';
import { routes, itineraries, checklist, climate, sources, recommendation } from './travel-content.mjs';
import { places } from './places.mjs';

const $ = (selector) => document.querySelector(selector);
const escape = (value) => String(value ?? '').replaceAll('·', ',').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const strings = (value) => Array.isArray(value) ? value.flatMap(strings) : value == null ? [] : [typeof value === 'object' ? Object.entries(value).map(([key, text]) => `${key}: ${text}`).join(' / ') : String(value)];
const money = (value) => `${Math.round(value).toLocaleString('ko-KR')}원`;
const compactMoney = (value) => `${(value / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}만원`;
const rangeText = ({ min, max }) => min === max ? compactMoney(min) : `${(min / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}만~${compactMoney(max)}`;
const safeUrl = (value) => { try { const url = new URL(value, location.href); return /^https?:$/.test(url.protocol) ? url.href : ''; } catch { return ''; } };
const link = (url, title, extra = '') => safeUrl(url) ? `<a href="${escape(safeUrl(url))}" target="_blank" rel="noopener noreferrer" ${extra}>${escape(title)}</a>` : escape(title);
const timeText = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? `추정 기준일 ${value}` : value && Number.isFinite(Date.parse(value)) ? `${new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value))} KST` : '조회 시각 없음';
const observationLabel = (row) => row.observation === 'listing' ? 'Google 표시, 판매처 재확인 전' : '판매처 화면';
const familyName = (key) => ({ P1: '우리 가족', P2: '김윤중 님 가족', total: '두 가족 합계', both: '두 가족 공통' })[key] || key;
const hotelNames = { atlantis: '아틀란티스 싼야', ritz: '리츠칼튼 싼야', mandarin: '만다린 오리엔탈 싼야', rosewood: '로즈우드 싼야', parkhyatt: '파크 하얏트 싼야', edition: '싼야 에디션', explorers: 'Disney Explorers Lodge', hollywood: 'Disney’s Hollywood Hotel' };
const queryNames = { 'FL-DIRECT-RT': '인천 ↔ 싼야 / 산둥 왕복', 'FL-HK-ICN-HKG': '인천 → 홍콩', 'FL-HK-HKG-SYX': '홍콩 → 싼야', 'FL-HK-SYX-ICN': '싼야 → 인천', 'HT-SANYA': '싼야 호텔', 'HT-HKDL': '디즈니 호텔', 'TK-HKDL': '디즈니 입장권' };
const sourceMap = new Map(sources.map((source) => [source.id, source]));
const sourceLinks = (ids) => `<div class="inline-sources">${(ids || []).map((id) => sourceMap.get(id)).filter(Boolean).map((source) => link(source.url, source.title)).join('')}</div>`;
let data;
let currentOptions = { ...DEFAULT_OPTIONS };
let itineraryRoute = 'DIRECT';

function readOptions() {
  const form = new FormData($('#budget-controls'));
  return {
    ...DEFAULT_OPTIONS, route: form.get('route'), hotel: form.get('hotel'), basis: form.get('basis'),
    disneyHotel: $('#disneyHotel').value, infant: $('#infant').checked, breakfast: $('#breakfast').checked,
    gala: $('#gala').checked, meals: form.get('meals'), view: form.get('view'),
  };
}

function setControls(options) {
  for (const [key, value] of Object.entries(options)) {
    if (key === 'route') document.querySelectorAll('[name="route"]').forEach((input) => { input.checked = input.value === value; });
    else if ($(`#${key}`)) {
      const input = $(`#${key}`);
      if (input.type === 'checkbox') input.checked = Boolean(value);
      else input.value = value;
    }
  }
}

function renderHero(options) {
  const range = priceRange(data, { ...options, route: recommendation.route || 'DIRECT', view: 'total' });
  $('#recommendation-title').innerHTML = `${escape(recommendation.title)} 두 가족 ${range.complete ? '예상 예산은' : '확인된 비용은'} <span class="amount-range">${escape(rangeText(range))}</span>입니다.${range.complete ? '' : ' 미확인 비용은 별도입니다.'}`;
  $('#recommendation-body').textContent = recommendation.body;
  $('#recommendation-counter').textContent = recommendation.counterargument;
  $('#hero-total').textContent = `${rangeText(range)}${range.complete ? '' : ' + 미확인 비용'}`;
  $('#hero-basis').textContent = `${hotelNames[options.hotel]} / 각 가족 1실. 최저가 사이트와 공식 홈페이지 기준 사이의 범위이며 추정 비용을 포함합니다. 식사와 추가 비용은 아래 선택을 따릅니다.`;
}

function renderRoutes(options) {
  const comparison = compareRoutes(data, options);
  $('#route-cards').innerHTML = ['DIRECT', 'HK'].map((key) => {
    const route = routes[key];
    const prices = comparison[key];
    return `<article class="route-card ${key === recommendation.route ? 'recommended' : ''}">
      <div class="card-heading"><h3>${escape(route.label)}</h3><span class="pill">${key === 'DIRECT' ? '싼야 5박' : '홍콩 1박 + 싼야 4박'}</span></div>
      <p class="route-subtitle"><strong>${escape(route.subtitle || (key === 'DIRECT' ? '한 숙소에서 쉬는 날을 늘립니다.' : '디즈니랜드에서 오후를 보냅니다.'))}</strong></p>
      <ol class="flight-list">${route.legs.map((leg) => `<li><strong>${escape(leg.label)} / ${escape(leg.flight)}</strong><span>${escape(leg.depart)} → ${escape(leg.arrive)}<br>${escape(leg.duration)}</span></li>`).join('')}</ol>
      <dl class="route-facts">${[['이동 시간', route.travelTime], ['이륙 횟수', route.takeoffs], ['입국 지점', route.immigration], ['저비용 항공', route.lccLegs], ['아이들 경험', route.kids]].map(([label, value]) => `<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>
      <table class="route-price-table"><caption class="sr-only">${escape(route.label)} 가족별 예산 비교, 원화</caption><thead><tr><th scope="col">가족</th><th scope="col">최저가 사이트</th><th scope="col">공식 홈페이지</th></tr></thead><tbody>
      ${['P1', 'P2'].map((party) => `<tr><td>${familyName(party)}</td><td>${compactMoney(prices.lowest.families[party].total)}</td><td>${compactMoney(prices.official.families[party].total)}</td></tr>`).join('')}
      <tr class="sum"><td>두 가족 합계</td><td>${compactMoney(prices.lowest.total)}</td><td>${compactMoney(prices.official.total)}</td></tr></tbody></table>
      <p class="route-cost-note">${escape(hotelNames[options.hotel])}, 가족마다 1실 / ${key === 'DIRECT' ? '5박' : '4박 + 디즈니 호텔 1박'}입니다. 공식 요금 미확인 항목과 현지비는 추정치를 포함합니다.</p>${sourceLinks(route.sourceIds)}
    </article>`;
  }).join('');
}

function renderBudget(options) {
  const result = calculateBudget(data, options);
  $('#disney-control').hidden = options.route !== 'HK';
  $('#disneyHotel').disabled = options.route !== 'HK';
  $('#result-label').textContent = familyName(options.view);
  $('#grand-total').value = `${money(result.total)}${result.complete ? '' : ' (부분합)'}`;
  $('#grand-total').dataset.amount = String(result.total);
  $('#budget-announcement').textContent = `${familyName(options.view)} 예상 예산 ${money(result.total)}`;
  $('#nights-badge').textContent = `싼야 ${result.nights}박${options.route === 'HK' ? ' + 홍콩 1박' : ''}`;
  $('#family-totals').innerHTML = ['P1', 'P2'].map((party) => `<div class="family-total">${familyName(party)}<strong>${money(result.families[party].total)}</strong></div>`).join('');
  const parties = options.view === 'total' ? ['P1', 'P2'] : [options.view];
  const lines = parties.flatMap((party) => result.families[party].lines.map((line) => ({ ...line, party })));
  const rooms = lines.filter((line) => line.roomName || /싼야 호텔|디즈니 호텔/.test(line.label));
  $('#room-summary').innerHTML = rooms.map((line) => `<div class="room-note" data-room-party="${escape(line.party)}" data-room-item="${escape(line.id)}"><strong>${familyName(line.party)} / ${escape(line.label)}</strong><p>${escape(line.roomName || '객실 이름 미확인')} ${line.missingPrice ? '— 가격 못 얻음, 추정치 사용' : ''}</p>${strings(line.notes).filter((note) => /4인 기준 값을 그대로 씀|화면 문구로 확인/.test(note)).map((note) => `<p>${escape(note)}</p>`).join('')}${line.roomDifferenceNote ? `<p class="room-difference">${escape(line.roomDifferenceNote)}</p>` : ''}</div>`).join('');
  const groups = new Map();
  for (const line of lines) {
    const key = line.id.replace(/^P[12][:_-]/, '').replace(/[:_-]P[12]$/, '');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(line);
  }
  $('#line-items').innerHTML = [...groups].map(([key, group]) => {
    const amount = group.reduce((sum, line) => sum + line.amount, 0);
    const estimate = group.some((line) => line.estimate);
    const missing = group.some((line) => line.missingPrice);
    return `<article class="line-item" data-line="${escape(key)}"><div class="line-head"><span>${escape(group[0].label)}</span><strong>${money(amount)}</strong></div>
      ${group.map((line) => `<p class="line-item-source"><span class="source-badge ${line.estimate ? 'estimate' : ''}">${line.missingPrice ? '가격 못 얻음 — 추정치 사용' : line.estimate ? '추정' : line.amount === 0 ? '포함 / 제외' : '수집 가격'}</span>${parties.length > 1 ? `${familyName(line.party)} ${money(line.amount)} / ` : ''}${link(line.sourceUrl, line.sourceLabel || '계산 기준')} ${line.capturedAt ? ` / ${timeText(line.capturedAt)}` : ''}</p>`).join('')}
      <details class="line-detail" ${missing ? 'open' : ''}><summary>${estimate ? '추정 근거와 계산식' : '가격 조건과 계산 기준'}</summary><ul>${group.flatMap((line) => strings(line.notes).map((note) => `<li>${parties.length > 1 ? `${familyName(line.party)}: ` : ''}${escape(note)}</li>`)).join('')}</ul></details>
    </article>`;
  }).join('');
  const warnings = [...new Set(strings(result.warnings))];
  $('#warning-count').textContent = warnings.length ? `(${warnings.length})` : '';
  $('#budget-warnings').innerHTML = warnings.map((warning) => `<li>${escape(warning)}</li>`).join('');
  const fx = data.fx;
  $('#fx-note').innerHTML = `${fx.fallback ? '환율 자료 없음 — 대체 환율 사용. ' : ''}${['HKD', 'CNY', 'USD'].map((currency) => `1 ${currency} = ${Number(fx.rates[currency]).toLocaleString('ko-KR', { maximumFractionDigits: 4 })}원`).join(' / ')}.<br>${link(fx.sourceUrl, fx.sourceName || '환율 출처')} / 환율 기준일 ${escape(fx.rateDate)}${fx.capturedAt ? ` / 조회 ${timeText(fx.capturedAt)}` : ''}. ${escape(fx.note)}`;
  renderRitzChecklist(options);
  window.sanyaBudget = { options: { ...options }, total: result.total, nights: result.nights, families: result.families };
}

function rowGroupKey(row) { return [row.queryId, row.itemKey, row.stayId || '', row.party || '공통'].join('|'); }
function rowGroupTitle(row) {
  const item = hotelNames[row.itemKey] || queryNames[row.queryId] || row.itemKey;
  const stay = row.stayId === 'S5' ? '12/27–1/1, 5박' : row.stayId === 'S4' ? '12/28–1/1, 4박' : row.stayId === 'D1' ? '12/27–28, 1박' : '';
  return `${item}${/cheapest-nonstop/.test(row.itemKey) ? ' / 새벽 LCC, 계산 제외' : ''}${stay ? ` / ${stay}` : ''} / ${familyName(row.party || '공통')}`;
}
function visibleRow(row, filter) {
  if (filter === 'all') return true;
  if (filter === 'flights') return row.queryId.startsWith('FL-');
  if (filter === 'hotels') return row.queryId === 'HT-SANYA';
  if (filter === 'disney') return ['HT-HKDL', 'TK-HKDL'].includes(row.queryId);
  if (row.queryId === 'HT-SANYA') return row.itemKey === currentOptions.hotel && row.stayId === (currentOptions.route === 'DIRECT' ? 'S5' : 'S4');
  return currentOptions.route === 'DIRECT' ? row.queryId === 'FL-DIRECT-RT' : row.queryId !== 'FL-DIRECT-RT';
}
function statusLabel(row) { return row.statusLabel || ({ ok: '가격 수집', blocked: '막힘', no_availability: row.queryId.startsWith('FL-') ? '판매 없음' : '빈방 없음', error: '오류', not_listed: '미표시', not_checked: '미조회' })[row.status] || row.status; }
function yesNo(value, yes, no) { return value === true ? yes : value === false ? no : '미확인'; }

function renderPrices() {
  const rows = data.rows.filter((row) => visibleRow(row, $('#price-filter').value));
  const groups = new Map();
  rows.forEach((row) => { const key = rowGroupKey(row); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(row); });
  $('#price-count').textContent = `${groups.size}개 항목 / 판매처 표시 ${rows.length}개`;
  $('#price-tables').innerHTML = [...groups].map(([key, group], index) => {
    const available = group.filter((row) => row.status === 'ok' && Number.isFinite(row.amountKRW) && row.amountKRW > 0);
    const lowest = Math.min(...available.map((row) => row.amountKRW));
    const sorted = [...group].sort((a, b) => (a.status === 'ok' ? a.amountKRW ?? Infinity : Infinity) - (b.status === 'ok' ? b.amountKRW ?? Infinity : Infinity));
    return `<details class="price-group" ${index === 0 ? 'open' : ''} data-price-group="${escape(key)}"><summary>${escape(rowGroupTitle(group[0]))}<span class="small">${group.length}개 표시</span></summary><div class="table-wrap"><table class="price-table"><caption class="sr-only">${escape(rowGroupTitle(group[0]))} 사이트별 가격과 조건</caption><thead><tr><th scope="col">판매처 / 상태</th><th scope="col">가족 또는 1실 총액</th><th scope="col">객실 / 운임 / 조건</th><th scope="col">조회 시각 / 출처</th></tr></thead><tbody>${sorted.map((row) => {
      const hotel = row.queryId.startsWith('HT-');
      const conditions = strings(row.conditions);
      const notes = [...new Set([...conditions, ...strings(row.notes)])];
      return `<tr data-row-id="${escape(row.rowId)}" data-seller="${escape(row.seller || row.site)}" data-amount="${row.status === 'ok' ? escape(row.amount) : ''}" data-currency="${escape(row.currency)}"><td><strong>${escape(row.seller || row.site)}</strong><span class="small">${escape(statusLabel(row))}${row.observation ? ` / ${escape(observationLabel(row))}` : ''}</span><div class="badges">${row.official ? '<span class="pill">공식 판매처</span>' : ''}${row.status === 'ok' && row.amountKRW === lowest ? '<span class="pill">표시 최저</span>' : ''}${row.budgetExclusionReasons?.length || row.eligibleForBudget === false && !row.official ? '<span class="pill warn">계산 제외</span>' : ''}</div></td>
      <td><strong>${row.status === 'ok' && Number.isFinite(row.amountKRW) ? money(row.amountKRW) : '가격 못 얻음'}</strong>${row.currency && row.currency !== 'KRW' && row.amount != null ? `<span class="small">${escape(row.currency)} ${Number(row.amount).toLocaleString('ko-KR')}</span>` : ''}</td>
      <td><strong>${escape(row.roomName || (hotel ? '객실 이름 미확인' : row.flight?.fareBrand || '운임 종류는 조건 상세 참조'))}</strong>${hotel ? '<span class="pill warn">같은 객실인지 미확인</span>' : ''}<p class="condition-flags">세금 ${yesNo(row.taxesIncluded, '포함', '별도')} / 환불 ${yesNo(row.refundable, '가능, 수수료 확인', '불가')}${hotel ? ` / 조식 ${yesNo(row.breakfastIncluded, '포함, 인원 확인', '별도')}` : row.queryId.startsWith('FL-') ? ` / 위탁 ${yesNo(row.checkedBagIncluded, '포함', '별도')}` : ''}</p><details><summary>조건 상세</summary><p>${escape(notes.join('\n\n') || '세부 조건을 얻지 못했습니다.')}</p></details></td>
      <td><strong>${timeText(row.capturedAt)}</strong>${link(row.url, row.observation === 'listing' ? 'Google 조회 화면 ↗' : '조회한 페이지 ↗')}</td></tr>`;
    }).join('')}</tbody></table></div></details>`;
  }).join('') || '<p class="notice">이 항목의 수집 행이 아직 없습니다. 계산기에는 가격을 얻지 못했다고 표시하고 추정치를 씁니다.</p>';
}

function renderItinerary() {
  document.querySelectorAll('[data-itinerary]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.itinerary === itineraryRoute)));
  $('#itinerary-days').innerHTML = itineraries[itineraryRoute].map((day, index) => `<article class="day-card"><span class="day-date">DAY ${index + 1} / ${escape(day.date)} ${escape(day.weekday || '')}</span><h3><strong>${escape(day.title)}</strong></h3><ul>${(day.events || []).map((event) => `<li><time>${escape(event.time)}</time><span>${escape(event.text)}</span></li>`).join('')}</ul><div class="rest-block"><strong>아이 휴식</strong><br>${escape(day.rest)}</div>${day.note ? `<p class="day-note">${escape(day.note)}</p>` : ''}${sourceLinks(day.sourceIds)}</article>`).join('');
}

function renderRitzChecklist(options) {
  const gap = ritzRoomPriceGap(data, options.route);
  $('#ritz-room-gap').textContent = gap
    ? `호텔이 2살 아이를 포함한 4인 투숙과 같은 요금을 허용하면 김윤중 님 가족도 일반 객실의 3인 공식가를 쓸 수 있습니다. ${gap.nights}박 객실료 차액은 ${money(gap.suite.amountKRW)} − ${money(gap.standard.amountKRW)} = ${money(gap.gapKRW)}이며 호텔 답변 전에는 예산에서 빼지 않습니다.`
    : '호텔이 2살 아이를 포함한 4인 투숙과 같은 요금을 허용하면 김윤중 님 가족도 일반 객실의 3인 공식가를 쓸 수 있습니다. 같은 숙박일의 두 공식 가격을 얻지 못해 차액은 표시하지 않습니다.';
  $('#ritz-room-sources').innerHTML = gap ? `${link(gap.standard.url, `${gap.nights}박 일반 객실과 정원 규정`)}${link(gap.suite.url, `${gap.nights}박 4인 스위트 요금`)}` : link('./research/summary.md', '수집한 객실 조건');
}

function renderContent() {
  renderItinerary();
  $('#checklist-items').innerHTML = checklist.map((item) => `<article class="check-card"><input type="checkbox" id="check-${escape(item.id)}"><div><label for="check-${escape(item.id)}">${escape(item.title)}</label><p>${escape(item.body)}</p>${sourceLinks(item.sourceIds)}</div></article>`).join('');
  $('#checklist-items').insertAdjacentHTML('beforeend', '<article class="check-card" id="ritz-crib-check"><input type="checkbox" id="check-ritz-crib"><div><label for="check-ritz-crib">리츠칼튼 일반 객실에 2살 아이를 유아용 침대로 넣을 수 있는지 호텔에 묻습니다.</label><p id="ritz-room-gap"></p><div id="ritz-room-sources" class="inline-sources"></div></div></article>');
  $('#places-title').textContent = `싼야 가족 명소 ${places.length}곳`;
  $('#place-cards').innerHTML = places.map((place) => `<article class="place-card" data-place="${escape(place.id)}"><h3>${escape(place.name)}</h3><p class="place-conclusion"><strong>${escape(place.conclusion)}</strong></p><p>${escape(place.body)}</p><div class="inline-sources">${link(place.sourceUrl, place.sourceLabel)}${link(place.mapUrl, 'Google Maps ↗')}</div></article>`).join('');
  $('#weather-summary').textContent = climate.summary;
  $('#weather-note').textContent = climate.note;
  $('#weather-cards').innerHTML = climate.cities.map((city) => `<article class="weather-card"><h3>${escape(city.name)}</h3><div class="weather-period">${escape(city.period)}</div><div class="weather-stats">${[['최고', city.high, '°C'], ['최저', city.low, '°C'], ['평균', city.mean, '°C'], ['강수', city.rain, 'mm']].map(([label, value, unit]) => `<div class="weather-stat"><span>${label}</span><strong>${value == null ? '미확인' : `${escape(value)}<small>${unit}</small>`}</strong></div>`).join('')}</div><p><strong>${escape(city.body)}</strong></p>${sourceLinks(city.sourceIds)}</article>`).join('');
}

function renderSources() {
  const all = [...sources];
  for (const place of places) all.push({ group: '싼야 가족 명소', title: place.name, url: place.sourceUrl }, { group: '명소 지도', title: place.name, url: place.mapUrl });
  for (const row of data.rows) all.push({ group: '가격 조회 원문', title: `${rowGroupTitle(row)} / ${row.seller || row.site}`, url: row.url, note: `${timeText(row.capturedAt)} / ${statusLabel(row)}` });
  for (const route of ['DIRECT', 'HK']) for (const basis of ['lowest', 'official']) {
    const budget = calculateBudget(data, { ...currentOptions, route, basis, view: 'total' });
    for (const party of ['P1', 'P2']) for (const line of budget.families[party].lines) {
      all.push({ group: line.estimate ? '추정 비용의 근거' : '가격 조회 원문', title: line.sourceLabel, url: line.sourceUrl });
    }
  }
  all.push({ group: '환율', title: data.fx.sourceName || '환율 출처', url: data.fx.sourceUrl, note: `환율 기준일 ${data.fx.rateDate} / ${data.fx.fallback ? '자료에 제시된 대체 환율' : timeText(data.fx.capturedAt)}` });
  const seen = new Set();
  const grouped = new Map();
  for (const source of all) {
    if (!safeUrl(source.url) || seen.has(source.url)) continue;
    seen.add(source.url);
    const group = source.group || '여행 자료';
    if (!grouped.has(group)) grouped.set(group, []);
    grouped.get(group).push(source);
  }
  $('#source-groups').innerHTML = [...grouped].map(([group, items]) => `<details class="source-group" ${group === '가격 조회 원문' ? '' : 'open'}><summary>${escape(group)} <span class="small">${items.length}개</span></summary><ul>${items.map((source) => `<li>${link(source.url, source.title || '출처 보기')}${source.note ? `<small>${escape(source.note)}</small>` : ''}</li>`).join('')}</ul></details>`).join('');
  $('#data-timestamp').textContent = `가격 마지막 관측: ${timeText(data.capturedAt)}. 판매처 화면의 관측값이며 실시간 예약 가격은 아닙니다.`;
}

function render() {
  currentOptions = readOptions();
  renderHero(currentOptions);
  renderRoutes(currentOptions);
  renderBudget(currentOptions);
  renderPrices();
  renderSources();
}

function updateCountdown() {
  const remaining = Math.max(0, new Date('2026-12-27T08:45:00+09:00').getTime() - Date.now());
  const days = Math.floor(remaining / 86400000);
  const hours = Math.floor(remaining / 3600000) % 24;
  const minutes = Math.floor(remaining / 60000) % 60;
  $('#countdown').textContent = remaining ? `${days}일 ${hours}시간 ${minutes}분` : '출발 시각이 지났습니다';
}

updateCountdown();
setInterval(updateCountdown, 60000);
try {
  const response = await fetch(new URL('./data/prices.json', import.meta.url));
  if (!response.ok) throw new Error(`가격 파일 응답: ${response.status}`);
  data = await response.json();
  setControls(DEFAULT_OPTIONS);
  renderContent();
  render();
  $('#budget-controls').addEventListener('change', render);
  $('#budget-controls').addEventListener('submit', (event) => event.preventDefault());
  $('#reset-budget').addEventListener('click', () => { setControls(DEFAULT_OPTIONS); render(); });
  $('#price-filter').addEventListener('change', renderPrices);
  document.querySelectorAll('[data-itinerary]').forEach((button) => button.addEventListener('click', () => { itineraryRoute = button.dataset.itinerary; renderItinerary(); }));
  document.body.dataset.ready = 'true';
} catch (error) {
  $('#load-error').hidden = false;
  $('#load-error').textContent = `가격 자료를 불러오지 못했습니다. 잠시 후 새로고침해 주세요. ${location.protocol === 'file:' ? '로컬 파일은 HTTP 서버로 열어야 합니다.' : ''}`;
  document.body.dataset.ready = 'error';
  console.error(error);
}
