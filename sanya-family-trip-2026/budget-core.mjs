export const DEFAULT_OPTIONS = Object.freeze({ route: 'DIRECT', hotel: 'atlantis', basis: 'lowest', disneyHotel: 'explorers', breakfast: true, gala: false, meals: 'basic', view: 'total' });
export const TRIP_HOTELS = Object.freeze(['atlantis', 'mandarin', 'ritz', 'rosewood', 'edition']);
export const DEFAULT_TRIP = Object.freeze({ ...DEFAULT_OPTIONS, secondHotel: 'mandarin', firstNights: 2, transferCNY: 300 });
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
const sanyaNights = (route) => route === 'HK' ? 4 : 5;

export function withCnyRate(data, rate) {
  const value = typeof rate === 'string' && /^\d*\.?\d+$/.test(rate.trim()) ? Number(rate) : rate;
  if (!Number.isFinite(value) || value <= 0) throw new RangeError('1위안당 원화 환율은 0보다 큰 숫자로 입력해 주세요.');
  const originalCnyRate = data.fx.originalCnyRate ?? data.fx.rates.CNY;
  const fx = { ...data.fx, rates: { ...data.fx.rates, CNY: value }, originalCnyRate, manualCnyRate: value !== originalCnyRate };

  // Keep the same comparison groups as tools/build-data.mjs, including ties across currencies.
  const group = (row) => JSON.stringify([row.queryId, row.itemKey, row.stayId, row.party, row.infantParty]);
  const lowest = new Map();
  const rows = data.rows.map((source) => {
    const row = { ...source };
    if (row.currency === 'CNY' && row.status === 'ok' && Number.isFinite(row.amount)) {
      row.amountKRW = round(row.amount * value);
      if (!Number.isSafeInteger(row.amountKRW)) throw new RangeError('환율을 적용한 금액이 너무 큽니다.');
    }
    if (validPrice(row)) {
      const key = group(row);
      lowest.set(key, Math.min(lowest.get(key) ?? Infinity, row.amountKRW));
    }
    return row;
  });
  for (const row of rows) row.lowestForItem = validPrice(row) && row.amountKRW === lowest.get(group(row));
  return { ...data, fx, rows };
}

export function stayPlan(options = DEFAULT_TRIP) {
  const { route, hotel, secondHotel, firstNights } = { ...DEFAULT_OPTIONS, ...options };
  const nights = sanyaNights(route);
  if (secondHotel == null) return [{ key: hotel, nights }];
  if (![hotel, secondHotel].every((key) => TRIP_HOTELS.includes(key))) throw new Error('지원하지 않는 호텔입니다.');
  if (hotel === secondHotel) throw new Error('첫 숙소와 다른 호텔을 골라 주세요.');
  const requested = Math.trunc(firstNights);
  const first = Number.isFinite(requested) ? Math.max(1, Math.min(nights - 1, requested)) : DEFAULT_TRIP.firstNights;
  return [{ key: hotel, nights: first }, { key: secondHotel, nights: nights - first }];
}

export function selectPrice(data, query) {
  const compare = (a, b) => a.amountKRW - b.amountKRW || Number(b.party === query.party) - Number(a.party === query.party) || orderByPrice(a, b);
  let candidates = data.rows.filter((row) => matches(row, query) && validPrice(row) && permittedProduct(row) && !row.summaryOnly && !row.infantParty);
  if (query.party) {
    const own = candidates.filter((row) => row.party === query.party);
    if (query.queryId.startsWith('HT') && query.party === 'P1') {
      const reusable = candidates.filter((row) => row.party === 'P2' || !row.party);
      if (query.basis === 'official' && own.some((row) => row.official)) candidates = own;
      else if (query.basis === 'official' && reusable.some((row) => row.official)) candidates = reusable;
      else if (query.basis === 'official') candidates = own.some((row) => row.eligibleForBudget) ? own : reusable;
      // 최저가 기준에서는 두 인원으로 조회한 값 중 낮은 쪽을 쓰고 P2 값이면 재사용 표시를 붙인다.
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

// Old search notes stay in the seller table. Keep superseded ages out of both families' current estimates.
function currentTerms(row) {
  const terms = [...row.conditions, row.notes];
  const oldAges = /(^|[^0-9])2세|6[,/]2(?![0-9])|유아용\s*침대/;
  return terms.filter(term => !oldAges.test(term));
}

function selectedLine(id, label, selected, party) {
  return {
    id, label, party, amount: selected.amountKRW, sourceLabel: `${selected.seller}${selected.observation === 'listing' ? ' / Google 표시' : ''}`,
    sourceUrl: selected.url, capturedAt: selected.capturedAt, estimate: Boolean(selected.missingPrice), missingPrice: Boolean(selected.missingPrice),
    notes: unique([
      selected.missingPrice ? `${MISSING_PRICE}: ${won(selected.amountKRW)}. ${selected.fallbackReason}` : '',
      selected.reusedParty ? '4인 기준 값을 그대로 씀 — 3인 요금은 예약 전에 확인하세요.' : '',
      selected.roomName ? `객실: ${selected.roomName}` : selected.queryId.startsWith('HT') ? '객실명 미확인' : '',
      ...currentTerms(selected)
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
  const selected = selectPrice(data, query) ?? derivedFlight(data, query);
  if (!selected) return { line: missingLine(data, queryId, label, party, '해당 가족의 항공 총액과 성인/소아 1인 요금이 없습니다.'), selected: null };
  const line = selectedLine(queryId, label, selected, party);
  if (queryId === 'FL-DIRECT-RT') line.notes.unshift('SC8014 출국과 SC8013 귀국을 합친 왕복 총액입니다. 구간별 운임이 공개되지 않아 나누지 않았습니다.');
  return { line, selected };
}

function hotelLine(data, options, party, disney = false) {
  const queryId = disney ? 'HT-HKDL' : 'HT-SANYA';
  const itemKey = disney ? options.disneyHotel : options.hotel;
  const nights = disney ? 1 : sanyaNights(options.route);
  const id = disney ? 'disney-hotel' : 'sanya-hotel';
  const label = disney ? '디즈니 호텔 1박' : `싼야 호텔 ${nights}박`;
  const selected = selectPrice(data, { queryId, itemKey, stayId: disney ? 'D1' : `S${nights}`, party, basis: options.basis });
  if (selected) {
    const line = selectedLine(id, label, selected, party);
    if (selected.party === 'P2') {
      line.estimate = true;
      if (party === 'P2') line.notes.unshift('이전에 조회한 4인 객실료입니다. 예약 전에 7살과 4살을 입력해 정원과 조식, 총액을 확인하세요.');
    }
    if (disney || !options.secondHotel) line.notes.unshift(`객실 1개, ${nights}박 전체 금액입니다. 두 가족은 객실 2개를 각각 예약합니다.`);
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

function sanyaStay(data, options, party, { key, nights }, index) {
  const quote = hotelLine(data, { ...options, hotel: key }, party);
  const { line, selected } = quote;
  const fullNights = sanyaNights(options.route);
  const fullAmount = line.complete ? line.amount : null;
  Object.assign(line, { hotelKey: key, nights, fullNights, fullAmount, originalAmount: selected?.amount, originalCurrency: selected?.currency });
  if (!options.secondHotel) return quote;

  line.id = index === 0 ? 'sanya-hotel' : 'sanya-hotel-2';
  line.label = `${data.hotels.find((item) => item.key === key).name} ${nights}박`;
  if (line.complete) {
    line.amount = round(fullAmount * nights / fullNights);
    line.estimate = true;
    line.notes.unshift(`객실 1개 기준 ${won(fullAmount)} ÷ ${fullNights}박 × ${nights}박 = ${won(line.amount)} (추정). 날짜별 요금과 연박 혜택, 조식 조건은 실제 숙박일로 다시 확인하세요.`);
  }
  return quote;
}

function disneyTickets(data, options, party) {
  const family = data.parties[party];
  const children = family.children.filter((age) => age >= 3 && age <= 11).length;
  const rows = data.rows.filter((row) => row.queryId === 'TK-HKDL' && row.eligibleForBudget &&
    (!row.party || row.party === 'both' || row.party === party));
  const offers = [];
  const unitRows = [];
  for (const row of rows) {
    const pricing = row.ticketPricing;
    if (pricing.basis !== 'family_total') {
      unitRows.push(row);
      continue;
    }
    if (!validPrice(row)) continue;
    if (pricing.adults === family.adults && pricing.children === children) {
      offers.push({ row, amountKRW: row.amountKRW, familyTotal: true });
      continue;
    }
    // Reprice only when the dated total is exactly the sum of the quoted individual tickets.
    // A discounted bundle or the seller's separate search listing cannot price another family.
    const { adult, child } = row.ticketPrices;
    if (!Number.isFinite(adult) || !Number.isFinite(child) || pricing.unitPriceNote || pricing.adults * adult + pricing.children * child !== row.amount) continue;
    const amountKRW = round((family.adults * adult + children * child) * data.fx.rates[row.currency]);
    offers.push({ row, childRow: row, amountKRW, recalculated: true });
  }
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
    const { row, childRow, amountKRW } = preferred;
    const line = selectedLine('disney-tickets', '디즈니 입장권', { ...row, amountKRW, missingPrice,
      fallbackReason: missingPrice ? '공식 지정일 티켓 가격이 없어 다른 판매처의 요금으로 계산했습니다.' : '',
      // Raw family notes describe the original party, whose paid admission count may differ.
      ...(preferred.recalculated ? { conditions: row.conditions.filter(note => !note.startsWith('조회 총액은')), notes: '' } : {})
    }, party);
    if (preferred.recalculated) line.estimate = true;
    line.notes.unshift(preferred.familyTotal
      ? `성인 ${family.adults}명과 아동 ${children}명의 가족권 총액 ${row.currency} ${row.amount.toLocaleString('ko-KR')}을 적용했습니다.`
      : `성인 ${family.adults}명 × ${row.currency} ${row.ticketPrices.adult.toLocaleString('ko-KR')} + 아동 ${children}명 × ${childRow.currency} ${childRow.ticketPrices.child.toLocaleString('ko-KR')} = ${won(amountKRW)}.${preferred.recalculated ? ' 지정일 1일권 단가로 계산한 예상액입니다. 결제 전 총액을 확인하세요.' : ''}`);
    return line;
  }
  const prices = data.estimates.disneyTicketHKD[options.basis];
  const amount = (family.adults * prices.adult + children * prices.child) * data.fx.rates.HKD;
  return estimatedLine(data, 'disney-tickets', '디즈니 입장권', amount, party, [`${MISSING_PRICE}: 성인 ${family.adults}명 × HKD ${prices.adult} + 아동 ${children}명 × HKD ${prices.child} = ${won(amount)}.`, '12/27 지정일 티켓의 실제 가격은 예약 전에 확인하세요.'], { missingPrice: true, sourceUrl: data.estimates.disneyTicketSource });
}

function breakfastCost(data, options, { line, selected }) {
  const { nights } = line;
  const coverage = selected?.breakfastCoverage;
  const rate = data.estimates.breakfastCNY[options.meals];
  const prefix = options.secondHotel ? `[${line.label}] ` : '';
  if (coverage === 'all') return { cost: 0, note: prefix + '조회한 객실 요금에 가족 조식이 포함돼 있어 따로 더하지 않았습니다.' };
  if (coverage === 'adults_child_extra') {
    const { breakfastChildAmount: extra, breakfastChildCurrency: currency } = selected;
    const paid = data.parties[line.party].children.filter(age => age >= 6 && age <= 11);
    return {
      cost: extra * paid.length * nights * data.fx.rates[currency] / data.fx.rates.CNY,
      note: prefix + `${paid.map(age => age + '살').join(', ')} 조식비 ${currency} ${extra} × ${paid.length}명 × ${nights}회를 더했습니다.`
    };
  }
  if (coverage === 'none') return { cost: rate * nights, note: prefix + `조식 불포함 객실로, 가족 조식비 CNY ${rate} × ${nights}회를 더했습니다.` };
  if (!options.breakfast) return { cost: rate * nights, note: prefix + `조식 포함 인원이 확실하지 않아 가족 조식비 CNY ${rate} × ${nights}회를 예비비로 잡았습니다.` };
  return { cost: 0, note: prefix + '가족 조식이 포함된다고 가정했습니다. 실제로는 추가 요금이 생길 수 있습니다.' };
}

function familyBudget(data, options, party, stays) {
  const family = data.parties[party];
  const nights = sanyaNights(options.route);
  const lines = [];
  const flights = options.route === 'DIRECT'
    ? [flightLine(data, options, party, 'FL-DIRECT-RT', '항공: 인천 ↔ 싼야 왕복')]
    : [flightLine(data, options, party, 'FL-HK-ICN-HKG', '항공: 인천 → 홍콩'), flightLine(data, options, party, 'FL-HK-HKG-SYX', '항공: 홍콩 → 싼야'), flightLine(data, options, party, 'FL-HK-SYX-ICN', '항공: 싼야 → 인천')];
  lines.push(...flights.map((flight) => flight.line));
  const hotels = stays.map((stay, index) => sanyaStay(data, options, party, stay, index));
  lines.push(...hotels.map((hotel) => hotel.line));
  if (options.route === 'HK') { lines.push(hotelLine(data, options, party, true).line, disneyTickets(data, options, party)); }

  const baseMeals = data.estimates.mealsCNY[options.meals] * nights;
  const breakfasts = hotels.map((hotel) => breakfastCost(data, options, hotel));
  const breakfast = breakfasts.reduce((total, item) => total + item.cost, 0);
  const breakfastNotes = breakfasts.map((item) => item.note);
  const meal = data.estimates.disneyMealHKD;
  const hkMeals = options.route === 'HK' ? (family.adults * meal.adult + family.children.length * meal.child) * data.fx.rates.HKD : 0;
  lines.push(estimatedLine(data, 'meals', '식사', (baseMeals + breakfast) * data.fx.rates.CNY + hkMeals, party,
    [`싼야 점심과 저녁 CNY ${data.estimates.mealsCNY[options.meals]} × ${nights}일. 도착일과 출국일은 합쳐 하루분으로 잡은 가족 단위 추정치입니다.`, ...breakfastNotes,
      ...(options.route === 'HK' ? [`홍콩에서 먹을 한 끼와 간식 예산은 성인 ${family.adults}명 × HKD ${meal.adult} + 아동 ${family.children.length}명 × HKD ${meal.child}입니다.`] : [])]));
  const sanyaTransfer = data.estimates.transfers.sanyaCNY.basic;
  const transferAmount = sanyaTransfer * 2 * data.fx.rates.CNY + (options.route === 'HK' ? data.estimates.transfers.hongkongHKD * 2 * data.fx.rates.HKD : 0);
  lines.push(estimatedLine(data, 'transfers', '공항 이동', transferAmount, party,
    [`싼야 공항 왕복은 가족별 차량 1대, 편도 CNY ${sanyaTransfer} × 2회로 추정합니다. 호텔 위치와 카시트 요금은 확인되지 않았습니다.`, ...(options.route === 'HK' ? [`홍콩 공항 ↔ 디즈니 호텔은 편도 HKD ${data.estimates.transfers.hongkongHKD} × 2회입니다.`] : [])]));
  if (options.secondHotel) {
    const total = round(options.transferCNY * data.fx.rates.CNY);
    const share = party === 'P1' ? Math.ceil(total / 2) : Math.floor(total / 2);
    lines.push(estimatedLine(data, 'hotel-transfer', '호텔 간 이동', share, party,
      [`두 가족의 이동 예비비 CNY ${options.transferCNY}를 절반씩 나눴습니다. 실제 운임은 차량을 예약할 때 확인하고 예비비는 계산기에서 바꿀 수 있습니다.`],
      { sourceLabel: '계산기에서 정한 예비비', sourceUrl: '#budget', capturedAt: null }));
  }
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
  const lastHotel = stays.at(-1).key;
  const galaHotel = data.estimates.galaUSD[lastHotel] ? lastHotel : 'ritz';
  const galaRates = data.estimates.galaUSD[galaHotel];
  const galaChildren = family.children.filter(age => age >= 6 && age <= 11);
  const gala = options.gala ? (galaRates.adult * family.adults + galaRates.child * galaChildren.length) * data.fx.rates.USD : 0;
  lines.push(estimatedLine(data, 'gala', '12/31 갈라 디너', gala, party,
    options.gala ? [`${MISSING_PRICE} (${won(gala)}). ${galaHotel !== lastHotel ? '마지막 숙소의 요금을 알 수 없어 ' : ''}2025년 ${data.hotels.find((item) => item.key === galaHotel)?.name} 요금으로 계산했습니다. 성인 USD ${galaRates.adult} × ${family.adults}명 + ${galaChildren.map(age => age + '살').join(', ')} USD ${galaRates.child} × ${galaChildren.length}명.`,
      ...(family.children.includes(4) ? ['4살 요금은 확인하지 못해 합계에서 뺐습니다.'] : []),
      '2026년 요금과 의무 참석 여부는 미확인입니다. 평소 저녁 식비는 예비비로 유지했습니다.'] : ['선택하지 않아 0원입니다. 호텔이 갈라 참석을 의무로 정하면 추가됩니다.'],
    { sourceUrl: data.estimates.galaSource, estimate: options.gala, missingPrice: options.gala }));
  return { label: family.label, total: sum(lines), lines, complete: lines.every((line) => line.complete), warnings: unique(lines.flatMap((line) => line.notes.filter((note) => note.includes(MISSING_PRICE)))) };
}

export function calculateBudget(data, input = {}) {
  const options = { ...DEFAULT_OPTIONS, ...input };
  delete options.infant; // Legacy shared links can still contain this switch.
  if (!['DIRECT', 'HK'].includes(options.route) || !['lowest', 'official'].includes(options.basis) || !['P1', 'P2', 'total'].includes(options.view) || !['basic', 'comfortable'].includes(options.meals)) throw new Error('지원하지 않는 계산 조건입니다.');
  if (!data.disneyHotels.some((item) => item.key === options.disneyHotel)) throw new Error('지원하지 않는 호텔입니다.');
  const stays = stayPlan(options);
  if (!stays.every(({ key }) => data.hotels.some((item) => item.key === key))) throw new Error('지원하지 않는 호텔입니다.');
  if (options.secondHotel) {
    options.firstNights = stays[0].nights;
    const transfer = Number(options.transferCNY ?? DEFAULT_TRIP.transferCNY);
    if (!Number.isSafeInteger(round(transfer * data.fx.rates.CNY)) || transfer < 0) throw new Error('호텔 간 이동 예비비에 유효한 금액을 입력해 주세요.');
    options.transferCNY = transfer;
  }
  const families = Object.fromEntries(['P1', 'P2'].map((party) => [party, familyBudget(data, options, party, stays)]));
  for (const p2Hotel of families.P2.lines.filter((line) => line.hotelKey)) {
    const p1Hotel = families.P1.lines.find((line) => line.id === p2Hotel.id);
    if (p1Hotel.rowId && p1Hotel.roomName && !/suite|스위트|미확인|unknown/i.test(p1Hotel.roomName) && twoBedroom(p2Hotel.roomName) && p1Hotel.amount !== p2Hotel.amount) {
      p2Hotel.roomDifferenceNote = '우리 가족은 일반 객실, 김윤중 님 가족은 4인으로 조회된 2베드룸 스위트를 적용해 호텔비가 다릅니다.';
    } else if (p2Hotel.rowId && !data.rows.find((row) => row.rowId === p2Hotel.rowId)?.official && !twoBedroom(p2Hotel.roomName) && !/suite|스위트/i.test(p2Hotel.roomName ?? '')) {
      p2Hotel.roomDifferenceNote = p2Hotel.hotelKey === 'ritz'
        ? '공식 리조트 뷰 룸은 최대 3명입니다. 7살과 4살을 포함해 네 명이 함께 묵을 수 있는 객실을 호텔에 확인하세요.'
        : '4인 조건으로 검색한 요금입니다. 아이 두 명을 포함해 한 객실에 묵을 수 있는지 예약 전에 호텔에 확인하세요.';
    }
  }
  const chosen = options.view === 'total' ? Object.values(families) : [families[options.view]];
  return { total: chosen.reduce((total, family) => total + family.total, 0), families, lines: chosen.flatMap((family) => family.lines),
    nights: sanyaNights(options.route), warnings: unique(chosen.flatMap((family) => family.warnings)), complete: chosen.every((family) => family.complete), options };
}

export function ritzRoomPriceGap(data, route = 'DIRECT') {
  const nights = sanyaNights(route);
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
