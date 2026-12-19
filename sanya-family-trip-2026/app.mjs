import { setupActions } from './actions.mjs';
import { DEFAULT_TRIP, TRIP_HOTELS, calculateBudget, compareRoutes, ritzRoomPriceGap } from './budget-core.mjs';
import { routes, checklist, climate, sources, itineraries } from './travel-content.mjs';
import { places } from './places.mjs';
import { reviews } from './reviews.mjs';
import { $, escape, money, hotels, dates, weekdays, segments, photo, mountPhotos, renderHotels, renderPlaces } from './guide.mjs';
import { renderDays } from './days.mjs';
import { setupMap } from './map.mjs';
import { coordinateSources, venues } from './venues.mjs';

const strings = (value) => Array.isArray(value) ? value.flatMap(strings) : value == null ? [] : [typeof value === 'object' ? Object.entries(value).map(([key, text]) => `${key}: ${text}`).join(' / ') : String(value)];
const compactMoney = (value) => `${(value / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}만원`;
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
let currentOptions = { ...DEFAULT_TRIP };
let updateMap, updateActions;
const dateHere = () => new Intl.DateTimeFormat('sv-SE',{ timeZone:'Asia/Shanghai' }).format(new Date());
let dayIndex = Math.max(0,itineraries.DIRECT.findIndex(day=>day.date===dateHere()));
let near;

function seed(options) {
  for (const key of ['hotel','secondHotel']) {
    $('#'+key).innerHTML = TRIP_HOTELS.map(id=>`<option value="${id}">${hotels[id].short}</option>`).join('');
  }
  for (const [key,value] of Object.entries(options)) {
    const field = $('#budget-controls').elements.namedItem(key);
    if (key === 'firstNights') continue;
    if (field.type === 'checkbox') field.checked = value;
    else field.value = value;
  }
  render(null,options.firstNights);
}
function readOptions(changed, nights) {
  const form = $('#budget-controls');
  const values = new FormData(form);
  const route = values.get('route');
  if ($('#hotel').value === $('#secondHotel').value) {
    if (changed === 'secondHotel') $('#hotel').value = currentOptions.secondHotel;
    else $('#secondHotel').value = currentOptions.hotel;
  }
  const hk = route === 'HK';
  const total = hk ? 4 : 5;
  const firstNights = Math.min(Math.max(1,Math.trunc(nights || $('#firstNights').value || 2)),total-1);
  $('#firstNights').innerHTML = Array.from({length:total-1},(_,i)=>{
    const n = i+1, d = n+Number(hk);
    return `<option value="${n}">${dates[d]} (${weekdays[d]})  /  ${n}박 + ${total-n}박</option>`;
  }).join('');
  $('#firstNights').value = firstNights;
  const transferCNY = Math.min(99999,Math.max(0,Math.round(Number($('#transferCNY').value || 0))));
  $('#transferCNY').value = transferCNY;
  return {
    route, hotel:$('#hotel').value, secondHotel:$('#secondHotel').value, firstNights, transferCNY,
    basis:values.get('basis'), disneyHotel:$('#disneyHotel').value,
    breakfast:$('#breakfast').checked, gala:$('#gala').checked, meals:values.get('meals'), view:values.get('view'),
  };
}

function renderSummary(options, result) {
  const stops = segments(options);
  const hk = options.route==='HK';
  const total = result.families.P1.total + result.families.P2.total;
  const title = stops.map(t=>`${t.name} ${t.nights}박`).join(' → ');
  $('#trip-overview').innerHTML = `<div><small>${hk?'홍콩 디즈니 호텔 1박 후 싼야':'지난 경유 / 싼야 5박'}</small><b>${title}</b></div><div><small>두 가족 예상액</small><b>${money(total)} ›</b></div>`;
  $('#recommendation-title').textContent = options.hotel==='atlantis' && options.secondHotel==='mandarin'
    ? '아틀란티스에서는 워터파크와 수족관 중 한 곳을 고릅니다. 만다린 오리엔탈로 옮긴 뒤에는 바닷가에서 느긋하게 쉽니다.'
    : `${stops[0].name}에서 ${stops[0].nights}박을 보내고 ${stops[1].date.split(' ')[0]}에 ${stops[1].name}에 체크인합니다. 이날은 아이들이 쉴 수 있게 외출 일정을 비워 둡니다.`;
  stops.forEach((t,i)=>{
    const slot = i?'second':'first';
    $('#'+slot+'-pic').innerHTML = `${photo(t.key,{eager:true})}<span>${i?'두 번째':'첫'} 숙소</span>`;
    $('#'+slot+'-label').innerHTML = `${t.date} <b>${t.nights}박</b>`;
  });
  const subtotal = pattern => result.lines.filter(l=>pattern.test(l.id)).reduce((s,l)=>s+l.amount,0);
  const lodging = subtotal(/^(sanya-hotel|disney-hotel)/);
  const flights = subtotal(/^FL-/);
  const per = result.total/({P1:3,P2:4,total:7})[options.view];
  $('#subtotals').innerHTML = [['숙박',lodging],['항공과 숙박',lodging+flights],['현지비 등',result.total-lodging-flights],['1인 평균',per]].map(([label,amount])=>`<div>${label}<b>${money(amount)}</b></div>`).join('');
  const rows = stops.map((t,i)=>[t.date,t.name,t.nights,i?'sanya-hotel-2':'sanya-hotel']);
  if(hk) rows.unshift(['12/27 – 12/28',options.disneyHotel==='explorers'?'익스플로러스 로지':'할리우드 호텔',1,'disney-hotel']);
  $('#segment-table').innerHTML = `<table><thead><tr><th>숙박 구간</th><th>우리 가족</th><th>김윤중 님 가족</th></tr></thead><tbody>${rows.map(([date,name,n,id])=>
    `<tr><td><b>${name} ${n}박</b><small>${date}</small></td>${['P1','P2'].map(p=>`<td>${money(result.families[p].lines.find(l=>l.id===id).amount)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const reused = result.families.P1.lines.filter(l=>l.hotelKey && l.notes.some(n=>n.includes('4인 기준 값을'))).map(l=>hotels[l.hotelKey].short);
  $('#hero-basis').textContent = `싼야 숙박비는 ${result.nights}박 조회가를 숙박일 수에 따라 나눈 추정액입니다. ${reused.length ? reused.join(', ')+'의 3인 요금은 4인 가격으로 대신했습니다. ' : ''}김윤중 님 가족은 7살과 4살이 함께 묵을 수 있는지, 조식과 숙박 요금이 달라지는지 확인하세요.${options.basis==='official'?' 공식가가 없으면 다른 판매처의 가격을 썼습니다.':''}`;
  $('#questions').innerHTML = [
    ['숙소는 언제 옮기나요?',`${stops[1].date.split(' ')[0]}에 ${stops[0].name}에서 출발합니다. 짐을 맡길 곳과 두 번째 호텔의 이른 입실 가능 여부를 문의하세요.`],
    ['네 명이 한 방에 묵을 수 있나요?',stops.map(t=>hotels[t.key].caution).join(' ')],
    ['아이들 휴식 시간과 비 오는 날 일정은요?','호텔에 머무는 날에는 오후 1시부터 3시까지 비워 둡니다. 날짜별 일정의 B안에서 비가 올 때 갈 곳을 보세요.'],
    ['총액에 무엇이 들어가나요?',`두 가족 합계 ${money(total)}입니다. 항공권, 숙소, 식사, 이동, 수하물과 보험을 반영했습니다. ${hk?'홍콩 숙박과 디즈니 입장권도 포함합니다. ':''}싼야에서 따로 사는 입장권과 개인 쇼핑비는 별도입니다.`],
    ['귀국편은 몇 시인가요?','1월 1일 현지 시각 14:55 싼야 출발, 지난을 거쳐 한국 시각 22:50 인천 도착 예정입니다. 발권 전 운항 시각을 확인하세요.']
  ].map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('');
}
function renderRoutes(options) {
  const comparison = compareRoutes(data, options);
  $('#route-cards').innerHTML = ['DIRECT', 'HK'].map((key) => {
    const route = routes[key];
    const prices = comparison[key];
    return `<article class="route-card ${key === options.route ? 'recommended' : ''}">
      <div class="card-heading"><h3>${escape(route.label)}</h3><span class="pill">${key === 'DIRECT' ? '싼야 5박' : '홍콩 1박 + 싼야 4박'}</span></div>
      <p class="route-subtitle"><strong>${escape(route.subtitle || (key === 'DIRECT' ? '싼야에서 5박합니다.' : '디즈니랜드에서 오후를 보냅니다.'))}</strong></p>
      <ol class="flight-list">${route.legs.map((leg) => `<li><strong>${escape(leg.label)} / ${escape(leg.flight)}</strong><span>${escape(leg.depart)} → ${escape(leg.arrive)}<br>${escape(leg.duration)}</span></li>`).join('')}</ol>
      <dl class="route-facts">${[['이동 시간', route.travelTime], ['이륙 횟수', route.takeoffs], ['입국 지점', route.immigration], ['저비용 항공', route.lccLegs], ['아이들 경험', route.kids]].map(([label, value]) => `<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>
      <table class="route-price-table"><caption class="sr-only">${escape(route.label)} 가족별 예산 비교, 원화</caption><thead><tr><th scope="col">가족</th><th scope="col">최저가 사이트</th><th scope="col">공식 홈페이지</th></tr></thead><tbody>
      ${['P1', 'P2'].map((party) => `<tr><td>${familyName(party)}</td><td>${compactMoney(prices.lowest.families[party].total)}</td><td>${compactMoney(prices.official.families[party].total)}</td></tr>`).join('')}
      <tr class="sum"><td>두 가족 합계</td><td>${compactMoney(prices.lowest.total)}</td><td>${compactMoney(prices.official.total)}</td></tr></tbody></table>
      <p class="route-cost-note">${segments({...options, route:key}).map(t=>t.name+" "+t.nights+"박").join(" → ")}, 가족마다 1실 / ${key === 'DIRECT' ? '5박' : '4박 + 디즈니 호텔 1박'}입니다. 공식 요금 미확인 항목과 현지비는 추정치를 포함합니다.</p>${sourceLinks(route.sourceIds)}
    </article>`;
  }).join('');
}

function renderBudget(options) {
  const result = calculateBudget(data, options);
  renderSummary(options,result);
  $('#disney-control').hidden = options.route !== 'HK';
  $('#disneyHotel').disabled = options.route !== 'HK';
  $('#result-label').textContent = familyName(options.view);
  exchange.render(result);
  $('#grand-total').value = `${money(result.total)}${result.complete ? '' : ' (부분합)'}`;
  $('#grand-total').dataset.amount = String(result.total);
  $('#budget-announcement').textContent = `${familyName(options.view)} 예상 예산 ${money(result.total)}`;
  $('#nights-badge').textContent = `싼야 ${result.nights}박${options.route === 'HK' ? ' + 홍콩 1박' : ''}`;
  $('#family-totals').innerHTML = ['P1', 'P2'].map((party) => `<div class="family-total">${familyName(party)}<strong>${money(result.families[party].total)}</strong></div>`).join('');
  const parties = options.view === 'total' ? ['P1', 'P2'] : [options.view];
  const lines = parties.flatMap((party) => result.families[party].lines.map((line) => ({ ...line, party })));
  const rooms = lines.filter(line => line.hotelKey || line.id==='disney-hotel');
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
  $('#fx-note').innerHTML = `1위안 = ${+fx.rates.CNY.toFixed(4)}원 (계산기 적용값). HKD와 USD는 ${link(fx.sourceUrl,'ECB')} 환율 기준일 ${fx.rateDate}의 값을 씁니다. 1 HKD = ${fx.rates.HKD.toFixed(2)}원, 1 USD = ${fx.rates.USD.toFixed(2)}원입니다.`;
  renderRitzChecklist(options);
  window.sanyaBudget = { options: { ...options }, total: result.total, nights: result.nights, families: result.families };
}

function rowGroupKey(row) { return [row.queryId, row.itemKey, row.stayId || '', row.party || '공통'].join('|'); }
function rowGroupTitle(row) {
  const item = hotelNames[row.itemKey] || queryNames[row.queryId] || row.itemKey;
  const stay = row.stayId === 'S5' ? '12/27–1/1, 5박' : row.stayId === 'S4' ? '12/28–1/1, 4박' : row.stayId === 'D1' ? '12/27–28, 1박' : '';
  if (row.queryId==='TK-HKDL') return '디즈니 입장권 / 최초 조회 기준';
  return `${item}${/cheapest-nonstop/.test(row.itemKey) ? ' / 새벽 LCC, 계산 제외' : ''}${stay ? ` / ${stay}` : ''} / ${familyName(row.party || '공통')}`;
}
function visibleRow(row, filter) {
  if (filter === 'all') return true;
  if (filter === 'flights') return row.queryId.startsWith('FL-');
  if (filter === 'hotels') return row.queryId === 'HT-SANYA';
  if (filter === 'disney') return ['HT-HKDL', 'TK-HKDL'].includes(row.queryId);
  if (row.queryId === 'HT-SANYA') return [currentOptions.hotel,currentOptions.secondHotel].includes(row.itemKey) && row.stayId === (currentOptions.route === 'DIRECT' ? 'S5' : 'S4');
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
      <td><strong>${escape(row.roomName || (hotel ? '객실 이름 미확인' : row.flight?.fareBrand || '운임 종류는 조건 상세 참조'))}</strong>${hotel ? '<span class="pill warn">같은 객실인지 미확인</span>' : ''}<p class="condition-flags">세금 ${yesNo(row.taxesIncluded, '포함', '별도')} / 환불 ${yesNo(row.refundable, '가능, 수수료 확인', '불가')}${hotel ? ` / 조식 ${yesNo(row.breakfastIncluded, '포함, 인원 확인', '별도')}` : row.queryId.startsWith('FL-') ? ` / 위탁 ${yesNo(row.checkedBagIncluded, '포함', '별도')}` : ''}</p><details><summary>처음 조회한 조건</summary><p>${escape(notes.join('\n\n') || '세부 조건을 얻지 못했습니다.')}</p></details></td>
      <td><strong>${timeText(row.capturedAt)}</strong>${link(row.url, row.observation === 'listing' ? 'Google 조회 화면 ↗' : '조회한 페이지 ↗')}</td></tr>`;
    }).join('')}</tbody></table></div></details>`;
  }).join('') || '<p class="notice">이 항목의 수집 행이 아직 없습니다. 계산기에는 가격을 얻지 못했다고 표시하고 추정치를 씁니다.</p>';
}

function renderRitzChecklist(options) {
  const gap = ritzRoomPriceGap(data, options.route);
  $('#ritz-room-gap').textContent = gap
    ? `같은 ${gap.nights}박을 조회했을 때 4인 스위트는 ${money(gap.suite.amountKRW)}, 3인 일반 객실은 ${money(gap.standard.amountKRW)}이었습니다. 객실 정원이 달라 차액 ${money(gap.gapKRW)}을 예산에서 빼지 않았습니다.`
    : '조회한 일반 객실의 정원은 3명입니다. 네 명이 함께 묵을 객실의 요금을 호텔에 확인하세요.';
  $('#ritz-room-sources').innerHTML = gap ? `${link(gap.standard.url, `${gap.nights}박 일반 객실과 정원 규정`)}${link(gap.suite.url, `${gap.nights}박 4인 스위트 요금`)}` : link('./research/summary.md', '수집한 객실 조건');
}

function renderContent() {
  const tasks = [
    {id:'split-rooms',title:'두 호텔에 실제 숙박일로 다시 견적을 받습니다.',body:'3인실과 4인실을 각각 문의하고 조식 인원, 취소 기한, 입장권과 연박 조건을 비교합니다.'},
    {id:'move-kids',title:'숙소를 옮기는 날의 차량과 아이들이 쉴 장소를 정합니다.',body:'7살, 6살, 4살 아이에게 맞는 카시트와 유모차를 실을 공간이 있는지 물어봅니다. 늦은 퇴실이나 이른 입실이 가능한지 호텔에 묻습니다.'},
    ...checklist,
  ];
  $('#checklist-items').innerHTML = tasks.map((item) => `<article class="check-card"><input type="checkbox" id="check-${escape(item.id)}"><div><label for="check-${escape(item.id)}">${escape(item.title)}</label><p>${escape(item.body)}</p>${sourceLinks(item.sourceIds)}</div></article>`).join('');
  $('#checklist-items').insertAdjacentHTML('beforeend', '<article class="check-card" id="ritz-room-check"><input type="checkbox" id="check-ritz-room"><div><label for="check-ritz-room">리츠칼튼에 성인 2명과 7살, 4살 아이가 한 방에 묵을 수 있는 객실을 문의합니다.</label><p id="ritz-room-gap"></p><div id="ritz-room-sources" class="inline-sources"></div></div></article>');
  $('#weather-summary').textContent = climate.summary;
  $('#weather-note').textContent = climate.note;
  $('#weather-cards').innerHTML = climate.cities.map((city) => `<article class="weather-card"><h3>${escape(city.name)}</h3><div class="weather-period">${escape(city.period)}</div><div class="weather-stats">${[['최고', city.high, '°C'], ['최저', city.low, '°C'], ['평균', city.mean, '°C'], ['강수', city.rain, 'mm']].map(([label, value, unit]) => `<div class="weather-stat"><span>${label}</span><strong>${value == null ? '미확인' : `${escape(value)}<small>${unit}</small>`}</strong></div>`).join('')}</div><p><strong>${escape(city.body)}</strong></p>${sourceLinks(city.sourceIds)}</article>`).join('');
}

function renderSources() {
  const all = [...sources];
  for (const [id,r] of Object.entries(reviews)) {
    const title = hotels[id]?.name || places.find(p=>p.id===id).name;
    all.push({group:'중국어 후기',title:title+' / '+(r.site || '씨트립'),url:r.url});
  }
  for(const h of Object.values(hotels)) all.push({group:'호텔',title:h.name,url:h.url});
  for(const v of venues) all.push({group:'주변 식당과 명소',title:v.name,url:v.url});
  for(const [key,url] of Object.entries(coordinateSources)) all.push({group:'지도 위치',title:hotels[key]?.name || places.find(p=>p.id===key)?.name || '싼야 공항',url});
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
  $('#source-groups').innerHTML = [...grouped].map(([group, items]) => `<details class="source-group" ><summary>${escape(group)} <span class="small">${items.length}개</span></summary><ul>${items.map((source) => `<li>${link(source.url, source.title || '출처 보기')}${source.note ? `<small>${escape(source.note)}</small>` : ''}</li>`).join('')}</ul></details>`).join('');
  $('#data-timestamp').textContent = `가격 마지막 관측: ${timeText(data.capturedAt)}. 판매처 화면의 관측값이며 실시간 예약 가격은 아닙니다.`;
}

import { setupExchange } from './exchange.mjs';

let exchange, timer;
function toast(text) {
  clearTimeout(timer); $('#toast').textContent=text; $('#toast').hidden=false;
  timer=setTimeout(()=>{$('#toast').hidden=true;},2600);
}
function showDay(index) {
  dayIndex=index;
  renderDays(currentOptions,dayIndex,{photo,link,sourceLinks});
  document.querySelectorAll('[data-itinerary]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.itinerary===currentOptions.route)));
}
function updateCountdown() {
  const hk=currentOptions.route==='HK';
  const remaining=Date.parse(hk?'2026-12-27T10:00:00+09:00':'2026-12-27T08:45:00+09:00')-Date.now();
  $('#countdown').textContent=remaining>0 ? `출발까지 ${Math.floor(remaining/86400000)}일 ${Math.floor(remaining/3600000)%24}시간` : dateHere()<='2027-01-01'?'여행 중':'여행 기록';
}
function updateCosts(){
  renderBudget(currentOptions);
  renderHotels(data,currentOptions,link);
  renderRoutes(currentOptions);
  renderPrices();
  renderSources();
}
function render(changed,nights) {
  const before=currentOptions;
  currentOptions=readOptions(changed,nights);
  if(before.route!==currentOptions.route) {
    $('#forecast').replaceChildren();
    $('#forecast-status').textContent='선택한 경로의 예보를 확인하세요.';
    forecastId++;
    $('#forecast-button').disabled=false;
  }
  updateCountdown();
  updateCosts();
  updateMap(currentOptions);
  updateActions(currentOptions);
  showDay(dayIndex);
  if(!near || before.hotel!==currentOptions.hotel || before.secondHotel!==currentOptions.secondHotel){
    near=currentOptions.hotel;
    renderPlaces(currentOptions,near);
  }
}
function setupChecks() {
  const checks=[...document.querySelectorAll('.check-card input')];
  function count(){
    const done=checks.filter(c=>c.checked).length;
    $('#progress').max=checks.length;$('#progress').value=done;
    $('#progress-label').textContent=`${done} / ${checks.length} 완료`;
    $('#ready-link').textContent=`준비 ${done}/${checks.length}`;
  }
  checks.forEach(c=>{
    const key='sanya-2026-'+c.id;
    try {c.checked=localStorage.getItem(key)==='1';} catch{}
    c.onchange=()=>{
      try {localStorage.setItem(key,c.checked?'1':'0');} catch{toast('이 브라우저에서는 체크한 내용을 저장할 수 없습니다.');}
      count();
    };
  });
  count();
}
let forecastId=0;
async function forecast() {
  const token=++forecastId, hk=currentOptions.route==='HK';
  const btn=$('#forecast-button'), status=$('#forecast-status');
  btn.disabled=true;status.textContent='예보를 불러오는 중입니다.';
  const load=async (latitude,longitude)=>{
    const query=new URLSearchParams({latitude,longitude,timezone:'Asia/Shanghai',forecast_days:16,daily:'temperature_2m_max,temperature_2m_min,precipitation_probability_max'});
    const res=await fetch('https://api.open-meteo.com/v1/forecast?'+query,{signal:AbortSignal.timeout(9000)});
    if(!res.ok) throw Error();
    return (await res.json()).daily;
  };
  try{
    const [syx,hkg]=await Promise.all([load(18.25,109.51),hk?load(22.31,114.04):null]);
    if(token!==forecastId)return;
    let shown=0;
    $('#forecast').innerHTML=itineraries.DIRECT.map(({date},i)=>{
      const d=hk && i===0?hkg:syx;
      const j=d.time.indexOf(date);
      const ok=j>=0 && [d.temperature_2m_min[j],d.temperature_2m_max[j],d.precipitation_probability_max[j]].every(Number.isFinite);
      if(ok)shown++;
      return `<div><small>${dates[i]} ${d===hkg?'홍콩':'싼야'}</small>${ok?`<b>${Math.round(d.temperature_2m_min[j])}~${Math.round(d.temperature_2m_max[j])}°</b>강수 ${d.precipitation_probability_max[j]}%`:'예보 없음'}</div>`;
    }).join('');
    status.textContent=shown?`${timeText(new Date().toISOString())} 조회 / 강수 확률은 하루 중 최댓값입니다.`:'여행 날짜가 예보 기간을 벗어났습니다.';
  }catch{if(token===forecastId)status.textContent='예보를 가져오지 못했습니다. 아래 평년값은 참고용입니다.';}
  finally{if(token===forecastId){btn.disabled=false;btn.textContent='예보 새로고침';}}
}
function setupNavigation(){
  const links=[...document.querySelectorAll('.section-nav a')];
  const sections=links.map(a=>$(a.hash));
  let active;
  const sync=()=>{
    const i=sections.findLastIndex(section=>section.getBoundingClientRect().top<=100);
    if(active===i)return;active=i;
    for(const [index,a] of links.entries()) {
      if(i===index) {
        a.setAttribute('aria-current','location');
        a.parentElement.scrollLeft=a.offsetLeft-(a.parentElement.clientWidth-a.offsetWidth)/2;
      } else a.removeAttribute('aria-current');
    }
  };
  addEventListener('scroll',sync,{passive:true});sync();
  $('#today').textContent=itineraries.DIRECT.some(d=>d.date===dateHere())?'오늘 일정 보기':'첫날 일정 보기';
  $('#today').onclick=()=>showDay(Math.max(0,itineraries.DIRECT.findIndex(day=>day.date===dateHere())));
  $('#all-hotels').onclick=()=>{$('#price-filter').value='hotels';renderPrices();};
  $('#open-help').onclick=()=>$('#help').showModal();
  $('#share').onclick=async()=>{
    const url=new URL(location.href);
    url.search=new URLSearchParams({...currentOptions,cny:data.fx.rates.CNY,day:dayIndex});
    url.searchParams.set('party',$('[data-party][aria-pressed="true"]').dataset.party);
    url.hash='start';
    try {await navigator.clipboard.writeText(url.href);toast('숙소와 예산 조건이 담긴 링크를 복사했습니다.');}
    catch {window.prompt('이 링크를 복사하세요.',url.href);}
  };
}
function sharedConditions(params) {
  const o={...DEFAULT_TRIP};
  for(const key of Object.keys(o)){
    if(!params.has(key))continue;
    const value=params.get(key);
    if(typeof o[key]==='boolean') o[key]=value==='true';
    else if(typeof o[key]==='number'){if(Number.isSafeInteger(+value) && +value>=0)o[key]=+value;}
    else if([...document.querySelectorAll(`[name="${key}"] option, input[name="${key}"]`)].some(el=>el.value===value))o[key]=value;
    else if(['hotel','secondHotel'].includes(key) && TRIP_HOTELS.includes(value))o[key]=value;
  }
  if(o.hotel===o.secondHotel)o.secondHotel=TRIP_HOTELS.find(id=>id!==o.hotel);
  return o;
}

async function read(file) {
  const response=await fetch(new URL(file,import.meta.url));
  if(!response.ok) throw Error(file);
  return response.json();
}
try{
  const [original,bank,pics,sights,geo,extra]=await Promise.all(['data/prices.json','data/woori.json','photos/hotels.json','photos/places.json','data/geography.json','data/nearby.json'].map(read));
  const params=new URLSearchParams(location.search);
  if(/^[0-5]$/.test(params.get('day')))dayIndex=+params.get('day');
  mountPhotos([...pics,...sights],link);
  $('#cover-photo').innerHTML=photo('all',{eager:true});
  renderContent();setupChecks();
  updateMap=setupMap(geo,extra,link,toast);
  exchange=setupExchange(original,bank,link,value=>{data=value;if(document.body.dataset.ready==='true')updateCosts();});
  const cny=Number(params.get('cny'));
  exchange.apply(cny>=.01&&cny<=9999?cny:bank.base);
  updateActions=setupActions(original,toast);
  seed(sharedConditions(params));
  $('#budget-controls').onchange=e=>render(e.target.id);
  $('#budget-controls').onsubmit=e=>e.preventDefault();
  $('#reset-budget').onclick=()=>{seed(DEFAULT_TRIP);exchange.apply(exchange.base);};
  $('#swap').onclick=()=>{
    $('#hotel').value=currentOptions.secondHotel;
    $('#secondHotel').value=currentOptions.hotel;
    render();
  };
  $('#forecast-button').onclick=forecast;
  $('#price-filter').onchange=renderPrices;
  document.addEventListener('click',e=>{
    const btn=e.target.closest('button');if(!btn)return;
    const {pick,slot,near:base,day,itinerary}=btn.dataset;
    if(pick){
      const id=slot==='0'?'hotel':'secondHotel';
      $('#'+id).value=pick;render(id);
      toast(segments(currentOptions).map(t=>t.name+' '+t.nights+'박').join(' → ')+' / '+$('#grand-total').value);
      $(`[data-pick="${pick}"][data-slot="${slot}"]`).focus({preventScroll:true});
    }
    if(base){near=base;renderPlaces(currentOptions,near);}
    if(day!==undefined)showDay(+day);
    if(itinerary){$(`[name="route"][value="${itinerary}"]`).checked=true;render();}
  });
  setupNavigation();setInterval(updateCountdown,60000);
  document.body.dataset.ready='true';
  if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
}catch(error){
  $('#load-error').hidden=false;
  $('#load-error').textContent='여행 자료를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.';
  document.body.dataset.ready='error';console.error(error);
}
