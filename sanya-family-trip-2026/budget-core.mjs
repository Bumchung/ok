export const DEFAULT_OPTIONS = Object.freeze({ route: 'DIRECT', hotel: 'atlantis', basis: 'lowest', disneyHotel: 'explorers', infant: false, breakfast: true, gala: false, meals: 'basic', view: 'total' });
export const MISSING_PRICE = '가격 못 얻음 — 추정치 사용';
const round = (value) => Math.round(value);
const won = (value) => `${round(value).toLocaleString('ko-KR')}원`;
const sum = (items) => items.reduce((total, item) => total + item.amount, 0);
const unique = (items) => [...new Set(items.filter(Boolean))];
const orderByPrice = (a, b) => a.amountKRW - b.amountKRW || Number(b.observation === 'seller') - Number(a.observation === 'seller') || String(b.capturedAt).localeCompare(String(a.capturedAt));
const validPrice = (row) => row.status === 'ok' && Number.isFinite(row.amountKRW);
const matches = (row, query) => ['queryId', 'itemKey', 'stayId'].every((key) => query[key] === undefined || row[key] === query[key]);
const permittedProduct = (row) => !row.budgetExclusionReasons?.length;
const twoBedroom = (roomName) => /(?:2|two)[-\s]*(?:베드룸|bedrooms?)/i.test(roomName ?? '');

export function selectPrice(data, query) {
  const compare = (a, b) => a.amountKRW - b.amountKRW || Number(b.party === query.party) - Number(a.party === query.party) || orderByPrice(a, b);
  let candidates = data.rows.filter((row) => matches(row, query) && validPrice(row) && permittedProduct(row) && !row.summaryOnly && row.infantParty === Boolean(query.infant));
  if (query.party) {
    const own = candidates.filter((row) => row.party === query.party);
    if (query.queryId.startsWith('HT') && query.party === 'P1') {
      const reusable = candidates.filter((row) => row.party === 'P2' || !row.party);
      if (query.basis === 'official' && own.some((row) => row.official)) candidates = own;
      else if (query.basis === 'official' && reusable.some((row) => row.official)) candidates = reusable;
      else if (query.basis === 'official') candidates = own.some((row) => row.eligibleForBudget) ? own : reusable;
      // 최저가 기준: 3인 가족은 4인으로 조회한 같은 호텔 값보다 비쌀 수 없으므로 둘 중 낮은 값을 쓰고, P2 값이면 재사용 표시를 붙인다.
      else candidates = [...own, ...reusable];
    } else if (own.length) candidates = own;
    else candidates = candidates.filter((row) => !row.party && !query.queryId.startsWith('FL'));
  }
  const directOfficial = candidates.filter((row) => row.official && row.observation === 'seller');
  let selected;
  let missingPrice = false;
  let fallbackReason = '';
  if (query.basis === 'official') {
    selected = directOfficial.sort(compare)[0];
    if (!selected) {
      selected = candidates.filter((row) => row.official).sort(compare)[0];
      if (selected) fallbackReason = '공식 홈페이지 직접 가격을 얻지 못해 Google에 표시된 공식 판매가를 임시 적용했습니다.';
      else {
        selected = candidates.filter((row) => row.eligibleForBudget).sort(compare)[0];
        if (selected) fallbackReason = '공식 홈페이지 가격을 얻지 못해 같은 인원의 다른 판매처 가격을 임시 적용했습니다. 공식 예약 가능 여부는 확인되지 않았습니다.';
      }
      missingPrice = Boolean(selected);
    }
  } else {
    selected = candidates.filter((row) => row.eligibleForBudget).sort(compare)[0];
    if (!selected && query.queryId.startsWith('FL')) {
      selected = candidates.filter((row) => row.official).sort(compare)[0];
      if (selected) { missingPrice = true; fallbackReason = '판매처에서 수하물 조건을 확인한 가격이 없어 Google의 공식 판매가를 임시 적용했습니다.'; }
    }
  }
  return selected ? { ...selected, reusedParty: query.party === 'P1' && selected.party === 'P2', missingPrice, fallbackReason } : null;
}

function selectedLine(id, label, selected, party) {
  return {
    id, label, party, amount: selected.amountKRW, sourceLabel: `${selected.seller}${selected.observation === 'listing' ? ' / Google 표시' : ''}`,
    sourceUrl: selected.url, capturedAt: selected.capturedAt, estimate: Boolean(selected.missingPrice), missingPrice: Boolean(selected.missingPrice),
    notes: unique([
      selected.missingPrice ? `${MISSING_PRICE}: ${won(selected.amountKRW)}. ${selected.fallbackReason}` : '',
      selected.reusedParty ? '4인 기준 값을 그대로 씀 — 3인이면 같거나 낮음. 3인 전용 견적이 아닙니다.' : '',
      selected.roomName ? `객실: ${selected.roomName}` : selected.queryId.startsWith('HT') ? '객실명 미확인' : '',
      ...selected.conditions, selected.notes
    ]), roomName: selected.roomName, rowId: selected.rowId, complete: true
  };
}

function estimatedLine(data, id, label, amount, party, notes, overrides = {}) {
  return { id, label, amount: round(amount), party, sourceLabel: data.estimates.sourceLabel, sourceUrl: data.estimates.sourceUrl,
    capturedAt: data.estimates.capturedAt, estimate: true, missingPrice: false, notes: Array.isArray(notes) ? notes : [notes], roomName: null, complete: true, ...overrides };
}

function missingLine(data, id, label, party, reason) {
  return estimatedLine(data, id, label, 0, party, [`${MISSING_PRICE}: ${reason}`, '근거 있는 대체 금액이 없어 합계에서 빠졌습니다. 표시 합계는 부분합입니다.'], { missingPrice: true, complete: false });
}

function derivedFlight(data, query) {
  const source = data.rows.filter((row) => matches(row, query) && validPrice(row) && permittedProduct(row) && row.observation === 'seller' && !row.infantParty && row.passengerPrices?.adult !== undefined && row.passengerPrices?.child !== undefined).sort(orderByPrice)[0];
  if (!source) return null;
  const count = data.parties[query.party];
  const amount = source.passengerPrices.adult * count.adults + source.passengerPrices.child * count.children.length;
  return { ...source, amount, amountKRW: round(amount * data.fx.rates[source.currency]), missingPrice: true, fallbackReason: `${source.party}에 표시된 성인과 소아 1인 요금으로 ${query.party === 'P1' ? '우리 가족' : '김윤중 님 가족'}을 산술 환산했습니다. 별도 가족 견적은 아닙니다.`, reusedParty: false };
}

function flightLine(data, options, party, queryId, label) {
  const query = { queryId, itemKey: queryId, party, basis: options.basis };
  let selected = selectPrice(data, query) ?? derivedFlight(data, query);
  if (!selected) return { line: missingLine(data, queryId, label, party, '해당 가족의 항공 총액과 성인/소아 1인 요금이 없습니다.'), selected: null };
  let line = selectedLine(queryId, label, selected, party);
  if (queryId === 'FL-DIRECT-RT') line.notes.unshift('SC8014 출국과 SC8013 귀국을 합친 왕복 총액입니다. 구간별 운임이 공개되지 않아 나누지 않았습니다.');
  if (options.infant && party === 'P2') {
    const infantQuote = selectPrice(data, { ...query, infant: true });
    if (infantQuote) return { line: selectedLine(queryId, label, infantQuote, party), selected: infantQuote };
    if (queryId !== 'FL-HK-HKG-SYX') {
      line.estimate = true; line.missingPrice = true;
      line.sourceLabel += ' / 좌석 소아 금액을 예비비로 유지';
      line.notes.unshift(`유아 ${MISSING_PRICE}: 좌석 소아를 포함한 수집 총액 ${won(selected.amountKRW)}을 예비비로 유지합니다. 이 국제선에 적용되는 유아 운임을 얻지 못해 할인율이나 절감액을 만들지 않았습니다.`);
      return { line, selected };
    }
    const p1 = selectPrice(data, { ...query, party: 'P1' }) ?? derivedFlight(data, { ...query, party: 'P1' });
    if (!p1) return { line: missingLine(data, queryId, label, party, '유아를 동반한 견적과 유아 요금이 없습니다.'), selected };
    const infantAmount = data.estimates.hkInfantHKD * data.fx.rates.HKD;
    const formula = `우리 가족과 같은 좌석 3명의 총액 ${won(p1.amountKRW)} + 유아 1명 HKD ${data.estimates.hkInfantHKD}. 유아의 최종 세금/수수료는 재확인해야 합니다.`;
    line = selectedLine(queryId, label, p1, party);
    line.amount = round(p1.amountKRW + infantAmount);
    line.estimate = true; line.missingPrice = true;
    line.notes.unshift(`${MISSING_PRICE}: ${won(line.amount)}. ${formula}`);
    line.notes.push(`유아 1인 1구간 수수료 출처: ${data.estimates.hkInfantSource}`);
    line.sourceLabel += ' + 유아 요금 추정';
    selected = p1;
  }
  return { line, selected };
}

function hotelLine(data, options, party, disney = false) {
  const queryId = disney ? 'HT-HKDL' : 'HT-SANYA';
  const itemKey = disney ? options.disneyHotel : options.hotel;
  const nights = disney ? 1 : options.route === 'DIRECT' ? 5 : 4;
  const id = disney ? 'disney-hotel' : 'sanya-hotel';
  const label = disney ? '디즈니 호텔 1박' : `싼야 호텔 ${nights}박`;
  const selected = selectPrice(data, { queryId, itemKey, stayId: disney ? 'D1' : `S${nights}`, party, basis: options.basis });
  if (selected) {
    const line = selectedLine(id, label, selected, party);
    line.notes.unshift(`객실 1개, ${nights}박 전체 금액입니다. 두 가족은 객실 2개를 각각 예약합니다.`);
    return { line, selected };
  }
  if (disney) {
    const amount = data.estimates.disneyHotelUSD[itemKey] * data.fx.rates.USD;
    return { line: estimatedLine(data, id, label, amount, party, [`${MISSING_PRICE}: USD ${data.estimates.disneyHotelUSD[itemKey]} × 환율 = ${won(amount)}.`, '성인 2명 기준 과거 참고가이며 4인 수용 객실의 확정 견적이 아닙니다. 아동 동반 조건과 최종 세금을 확인해야 합니다.'], { sourceUrl: data.estimates.disneyHotelSource, missingPrice: true, roomName: '객실명 미확인' }), selected: null };
  }
  const nightly = data.estimates.hotelNightlyKRW[itemKey];
  if (!nightly) return { line: missingLine(data, id, label, party, '해당 호텔의 수집 가격과 근거 있는 참고가가 없습니다.'), selected: null };
  const reference = nightly.reduce((a, b) => a + b, 0);
  const amount = nights === 4 ? reference : reference + reference / 4;
  return { line: estimatedLine(data, id, label, amount, party, [`${MISSING_PRICE}: ${won(amount)}.`, `성인 2명 기준 과거 ${nightly.map(won).join(' + ')}${nights === 5 ? ' + 같은 4박 평균 1박' : ''}을 더한 예산입니다. 요청 인원과 객실의 예약가는 아닙니다.`], { missingPrice: true, roomName: '객실명 미확인' }), selected: null };
}

function disneyTickets(data, options, party) {
  const family = data.parties[party];
  const children = family.children.filter((age) => age >= 3 && age <= 11).length;
  const rows = data.rows.filter((row) => row.queryId === 'TK-HKDL' && row.eligibleForBudget && (!row.party || row.party === 'both' || row.party === party)
    && (!family.children.some((age) => age < 3) || row.ticketPrices.under3 === 0));
  const offers = rows.filter((row) => validPrice(row) && row.ticketPricing?.basis === 'family_total' && row.ticketPricing.adults === family.adults && row.ticketPricing.children === children && (!row.party || row.party === 'both' || row.party === party))
    .map((row) => ({ row, amountKRW: row.amountKRW, familyTotal: true }));
  const unitRows = rows.filter((row) => row.ticketPricing?.basis !== 'family_total');
  for (const adultRow of unitRows.filter((row) => row.ticketPrices.adult !== undefined)) {
    const childRow = adultRow.ticketPrices.child !== undefined ? adultRow : unitRows.find((row) => row.ticketPrices.child !== undefined && row.site === adultRow.site && row.currency === adultRow.currency && row.observation === adultRow.observation
      && row.official === adultRow.official && row.ticketPricing.date === adultRow.ticketPricing.date && row.ticketPricing.days === adultRow.ticketPricing.days && row.ticketPricing.tier === adultRow.ticketPricing.tier);
    if (!childRow) continue;
    offers.push({ row: adultRow, childRow, amountKRW: round((adultRow.ticketPrices.adult * family.adults + childRow.ticketPrices.child * children) * data.fx.rates[adultRow.currency]), familyTotal: false });
  }
  const officialOffer = offers.filter((offer) => offer.row.official && offer.row.observation === 'seller').sort(orderByPrice)[0];
  const preferred = options.basis === 'official' ? officialOffer ?? offers.sort(orderByPrice)[0] : offers.sort(orderByPrice)[0];
  if (preferred) {
    const missingPrice = options.basis === 'official' && !officialOffer;
    const line = selectedLine('disney-tickets', '디즈니 입장권', { ...preferred.row, amountKRW: preferred.amountKRW, missingPrice, fallbackReason: missingPrice ? '공식 지정일 티켓 가격이 없어 수집된 다른 사이트의 가족 입장권 가격을 임시 적용했습니다.' : '' }, party);
    line.notes.unshift(preferred.familyTotal
      ? `성인 ${family.adults}명과 6살 ${children}명의 가족권 총액 ${preferred.row.currency} ${preferred.row.amount}을 적용했습니다. 별도 단품 검색가는 합산하지 않으며 3세 미만은 무료입니다.`
      : `성인 2명 × ${preferred.row.currency} ${preferred.row.ticketPrices.adult} + 6살 1명 × ${preferred.childRow.currency} ${preferred.childRow.ticketPrices.child}. 3세 미만은 무료입니다.`);
    return line;
  }
  const prices = data.estimates.disneyTicketHKD[options.basis];
  const amount = (family.adults * prices.adult + prices.child) * data.fx.rates.HKD;
  return estimatedLine(data, 'disney-tickets', '디즈니 입장권', amount, party, [`${MISSING_PRICE}: 성인 2명 × HKD ${prices.adult} + 6살 1명 × HKD ${prices.child} = ${won(amount)}.`, '12/27 지정일 티켓의 확정 가격이 아닌 참고 예산입니다. 3세 미만은 무료이며 유아 탑승 선택과 별개입니다.'], { missingPrice: true, sourceUrl: data.estimates.disneyTicketSource });
}

function familyBudget(data, options, party) {
  const family = data.parties[party];
  const nights = options.route === 'DIRECT' ? 5 : 4;
  const lines = [];
  const flights = options.route === 'DIRECT'
    ? [flightLine(data, options, party, 'FL-DIRECT-RT', '항공: 인천 ↔ 싼야 왕복')]
    : [flightLine(data, options, party, 'FL-HK-ICN-HKG', '항공: 인천 → 홍콩'), flightLine(data, options, party, 'FL-HK-HKG-SYX', '항공: 홍콩 → 싼야'), flightLine(data, options, party, 'FL-HK-SYX-ICN', '항공: 싼야 → 인천')];
  lines.push(...flights.map((flight) => flight.line));
  const hotel = hotelLine(data, options, party);
  lines.push(hotel.line);
  if (options.route === 'HK') { lines.push(hotelLine(data, options, party, true).line, disneyTickets(data, options, party)); }

  const baseMeals = data.estimates.mealsCNY[options.meals] * nights;
  const coverage = hotel.selected?.breakfastCoverage ?? 'unknown';
  let breakfast = 0;
  const breakfastNotes = [];
  if (coverage === 'all') breakfastNotes.push('선택 객실의 가족 조식이 포함돼 있어 조식을 중복으로 더하지 않습니다.');
  else if (coverage === 'adults_child_extra') {
    const extra = hotel.selected.breakfastChildAmount;
    const currency = hotel.selected.breakfastChildCurrency;
    breakfast = extra * nights * data.fx.rates[currency] / data.fx.rates.CNY;
    breakfastNotes.push(`수집된 객실 조건에서 6살 조식은 ${currency} ${extra} × ${nights}회 별도입니다. 성인과 2살의 포함분은 더하지 않습니다.`);
  } else if (coverage === 'none') {
    breakfast = data.estimates.breakfastCNY[options.meals] * nights;
    breakfastNotes.push(`선택 객실은 조식 불포함으로 수집돼 가족 조식 CNY ${data.estimates.breakfastCNY[options.meals]} × ${nights}회를 별도로 추정합니다. 확인된 불포함 조건이 조식 가정보다 우선합니다.`);
  } else if (!options.breakfast) {
    breakfast = data.estimates.breakfastCNY[options.meals] * nights;
    breakfastNotes.push(`가족 조식 CNY ${data.estimates.breakfastCNY[options.meals]} × ${nights}회를 예비비로 넣었습니다. 포함 인원이 일부이거나 불명확하면 이 값이 실제 추가금보다 클 수 있습니다.`);
  } else breakfastNotes.push('조식 인원 또는 포함 여부가 미확인인 객실은 가족 조식이 포함된다고 가정했습니다. 실제 추가금이 생길 수 있습니다.');
  const hkMeals = options.route === 'HK' ? (family.adults * data.estimates.disneyMealHKD.adult + data.estimates.disneyMealHKD.child) * data.fx.rates.HKD : 0;
  lines.push(estimatedLine(data, 'meals', '식사', (baseMeals + breakfast) * data.fx.rates.CNY + hkMeals, party,
    [`싼야 점심과 저녁 CNY ${data.estimates.mealsCNY[options.meals]} × ${nights}일. 도착일과 출국일은 합쳐 하루분으로 잡은 가족 단위 추정치입니다.`, ...breakfastNotes,
      ...(options.route === 'HK' ? ['홍콩은 성인 HKD 190 × 2명 + 6살 HKD 125 한 끼와 간식 예산입니다. 2살은 나눠 먹는 것으로 가정했습니다.'] : [])]));
  const sanyaTransfer = data.estimates.transfers.sanyaCNY.basic;
  const transferAmount = sanyaTransfer * 2 * data.fx.rates.CNY + (options.route === 'HK' ? data.estimates.transfers.hongkongHKD * 2 * data.fx.rates.HKD : 0);
  lines.push(estimatedLine(data, 'transfers', '공항 이동', transferAmount, party,
    [`싼야 공항 왕복은 가족별 차량 1대, 편도 CNY ${sanyaTransfer} × 2회로 추정합니다. 호텔 위치와 카시트 요금은 확인되지 않았습니다.`, ...(options.route === 'HK' ? [`홍콩 공항 ↔ 디즈니 호텔은 편도 HKD ${data.estimates.transfers.hongkongHKD} × 2회입니다.`] : [])]));
  const uo = flights.find((flight) => flight.line.id === 'FL-HK-HKG-SYX');
  const bagsNeeded = options.route === 'HK' && uo?.selected?.checkedBagIncluded !== true;
  const bagAmount = bagsNeeded ? data.estimates.baggageHKD * 2 * data.fx.rates.HKD : 0;
  const bagLine = estimatedLine(data, 'baggage', '수하물', bagAmount, party,
    bagsNeeded ? [`HK Express 예약 시 성인 2명의 20kg 위탁 각 1개, HKD ${data.estimates.baggageHKD} × 2개를 추가하는 추정치입니다. 선택한 기본 항공 운임과 별도로 계산했습니다.`]
      : ['선택 운임에 포함된 수하물은 중복으로 더하지 않습니다. 공식가가 Google 표시뿐이면 동일한 수하물 포함 여부를 발권 전에 확인해야 합니다.'],
    { sourceUrl: bagsNeeded ? data.estimates.baggageSource : flights[0].line.sourceUrl, sourceLabel: bagsNeeded ? 'HK Express 수하물 요금표로 추정' : '선택 항공 운임의 포함분', estimate: bagsNeeded });
  lines.push(bagLine);
  const insurance = data.estimates.insuranceKRW.basic;
  lines.push(estimatedLine(data, 'insurance', '보험', insurance.adult * family.adults + insurance.child * family.children.length, party, [`6~7일 참고 보험료: 성인 ${won(insurance.adult)} × ${family.adults}명 + 어린이 ${won(insurance.child)} × ${family.children.length}명. 보장과 생년월일에 따른 실제 견적은 아닙니다.`]));
  const galaRates = data.estimates.galaUSD[options.hotel] ?? data.estimates.galaUSD.ritz;
  const gala = options.gala ? (galaRates.adult * family.adults + galaRates.child) * data.fx.rates.USD : 0;
  lines.push(estimatedLine(data, 'gala', '12/31 갈라 디너', gala, party,
    options.gala ? [`${MISSING_PRICE}: ${won(gala)}. 2025년 ${data.estimates.galaUSD[options.hotel] ? data.hotels.find((item) => item.key === options.hotel)?.name : '리츠칼튼'} 참고가로 성인 USD ${galaRates.adult} × 2명 + 6살 USD ${galaRates.child}을 계산했습니다.`, '2026년 요금, 2살 요금과 의무 참석 여부는 미확인입니다. 평소 저녁 식비는 예비비로 유지했습니다.'] : ['선택하지 않아 0원입니다. 호텔이 갈라 참석을 의무로 정하면 추가됩니다.'],
    { sourceUrl: data.estimates.galaSource, estimate: options.gala, missingPrice: options.gala }));
  return { label: family.label, total: sum(lines), lines, complete: lines.every((line) => line.complete), warnings: unique(lines.flatMap((line) => line.notes.filter((note) => note.includes(MISSING_PRICE)))) };
}

export function calculateBudget(data, input = {}) {
  const options = { ...DEFAULT_OPTIONS, ...input };
  if (!['DIRECT', 'HK'].includes(options.route) || !['lowest', 'official'].includes(options.basis) || !['P1', 'P2', 'total'].includes(options.view) || !['basic', 'comfortable'].includes(options.meals)) throw new Error('지원하지 않는 계산 조건입니다.');
  if (!data.hotels.some((item) => item.key === options.hotel) || !data.disneyHotels.some((item) => item.key === options.disneyHotel)) throw new Error('지원하지 않는 호텔입니다.');
  const families = Object.fromEntries(['P1', 'P2'].map((party) => [party, familyBudget(data, options, party)]));
  const p1Hotel = families.P1.lines.find((line) => line.id === 'sanya-hotel');
  const p2Hotel = families.P2.lines.find((line) => line.id === 'sanya-hotel');
  if (p1Hotel.rowId && p1Hotel.roomName && !/suite|스위트|미확인|unknown/i.test(p1Hotel.roomName) && twoBedroom(p2Hotel.roomName) && p1Hotel.amount !== p2Hotel.amount) {
    p2Hotel.roomDifferenceNote = '우리 가족은 일반 객실, 김윤중 님 가족은 4인으로 조회된 2베드룸 스위트를 적용해 호텔비가 다릅니다.';
  } else if (p2Hotel.rowId && !data.rows.find((row) => row.rowId === p2Hotel.rowId)?.official && !twoBedroom(p2Hotel.roomName) && !/suite|스위트/i.test(p2Hotel.roomName ?? '')) {
    p2Hotel.roomDifferenceNote = options.hotel === 'ritz'
      ? '호텔 공식 정원은 이 객실 최대 3명과 유아용 침대 1개입니다. 2살 아이를 유아용 침대로 받아 주는지 예약 전에 호텔에 확인해야 합니다.'
      : '4인이 이 객실에 묵을 수 있는지는 판매처 검색 결과로만 확인했습니다. 유아용 침대를 포함한 호텔 정원 규정을 예약 전에 확인해야 합니다.';
  }
  const chosen = options.view === 'total' ? Object.values(families) : [families[options.view]];
  return { total: chosen.reduce((total, family) => total + family.total, 0), families, lines: chosen.flatMap((family) => family.lines),
    nights: options.route === 'DIRECT' ? 5 : 4, warnings: unique(chosen.flatMap((family) => family.warnings)), complete: chosen.every((family) => family.complete), options };
}

export function ritzRoomPriceGap(data, route = 'DIRECT') {
  const nights = route === 'DIRECT' ? 5 : 4;
  const stayId = `S${nights}`;
  const rows = data.rows.filter((row) => row.queryId === 'HT-SANYA' && row.itemKey === 'ritz' && row.stayId === stayId
    && row.official && row.observation === 'seller' && validPrice(row) && permittedProduct(row));
  const standard = rows.filter((row) => row.party === 'P1' && row.roomName && !/suite|스위트/i.test(row.roomName)).sort(orderByPrice)[0];
  const suite = rows.filter((row) => row.party === 'P2' && twoBedroom(row.roomName)).sort(orderByPrice)[0];
  return standard && suite ? { stayId, nights, standard, suite, gapKRW: suite.amountKRW - standard.amountKRW } : null;
}

export function compareRoutes(data, options = {}) {
  return Object.fromEntries(['DIRECT', 'HK'].map((route) => [route, Object.fromEntries(['lowest', 'official'].map((basis) => [basis, calculateBudget(data, { ...options, route, basis, view: 'total' })]))]));
}

export function priceRange(data, options = {}) {
  const budgets = ['lowest', 'official'].map((basis) => calculateBudget(data, { ...options, basis, view: 'total' }));
  return { min: Math.min(...budgets.map((budget) => budget.total)), max: Math.max(...budgets.map((budget) => budget.total)), complete: budgets.every((budget) => budget.complete) };
}
