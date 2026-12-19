import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

export const FALLBACK_FX = { KRW: 1, HKD: 171.67, CNY: 200.64, USD: 1345.05 };
const ECB_URL = 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html';
const FACTS_URL = './research/FACTS.md';
const DISNEY_DATE = '2026-12-27';
const STATUS = { ok: '가격 확인', blocked: '막힘', no_availability: '빈방 없음', error: '오류', not_listed: '표시 없음', not_checked: '미조회', unavailable: '빈방 없음' };
const SITE = { google_flights: 'Google Flights', google_hotels: 'Google Hotels', trip_com: 'Trip.com', official: '공식 홈페이지', cathay_official: '캐세이퍼시픽 공식', shandong_official: '산둥항공 공식', hkexpress_official: 'HK Express 공식', koreanair_official: '대한항공 공식', agoda_kr: 'Agoda', booking_com: 'Booking.com', naver_hotel: '네이버 호텔', naver_flight: '네이버 항공', skyscanner_kr: 'Skyscanner', klook: 'Klook', kkday: 'KKday' };
const HOTEL_NAMES = { rosewood: '로즈우드 싼야', ritz: '리츠칼튼 싼야', mandarin: '만다린 오리엔탈 싼야', parkhyatt: '파크 하얏트 싼야', atlantis: '아틀란티스 싼야', edition: '싼야 EDITION' };
const PROPERTY_MATCH = { rosewood: /rosewood|로즈우드/i, ritz: /ritz|리츠칼튼/i, mandarin: /mandarin|만다린/i, parkhyatt: /hyatt|하얏트/i, atlantis: /atlantis|아틀란티스/i, edition: /edition|에디션/i, explorers: /disney|디즈니/i, hollywood: /disney|디즈니/i };
const number = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(String(value).replaceAll(',', ''));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};
const tidy = (value) => String(value ?? '').replaceAll('\u00b7', ',').replace(/\s+/g, ' ').trim();
const bool = (value) => value === true || value === 'true' ? true : value === false || value === 'false' ? false : null;
const safeUrl = (value) => {
  try { const url = new URL(String(value).split(' ')[0]); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
};

export function normalizeFx(input = null) {
  const candidates = input?.rates_to_krw ?? input?.krw_per_unit ?? input?.cross_rates ?? input?.rates ?? input?.currencies ?? input ?? {};
  const rates = { KRW: 1 };
  const fallbackCurrencies = [];
  for (const currency of ['HKD', 'CNY', 'USD']) {
    const entry = Array.isArray(candidates) ? candidates.find((item) => (item.currency ?? item.code) === currency) : (candidates[currency] ?? candidates[`${currency}_KRW`] ?? candidates[`${currency}/KRW`]);
    let rate = number(typeof entry === 'object' && entry ? entry.krw_per_unit ?? entry.krw_per_1 ?? entry.rate ?? entry.value ?? entry.krw : entry);
    if ((input?.base === 'EUR' || input?.base_currency === 'EUR') && rate && number(candidates.KRW)) rate = number(candidates.KRW) / rate;
    if (!rate) { rate = FALLBACK_FX[currency]; fallbackCurrencies.push(currency); }
    rates[currency] = rate;
  }
  const sourceUrl = safeUrl(input?.source_url ?? input?.url ?? input?.source?.url) || ECB_URL;
  return {
    rates, sourceUrl, sourceName: tidy(typeof input?.source === 'string' ? input.source : input?.source?.name) || (sourceUrl === ECB_URL ? 'European Central Bank' : '수집 환율'),
    rateDate: input?.rate_date ?? input?.date ?? (input ? '미확인' : '2026-12-18'),
    capturedAt: input?.captured_at ?? input?.date ?? '2026-12-18',
    fallback: fallbackCurrencies.length > 0, fallbackCurrencies,
    note: fallbackCurrencies.length ? `${fallbackCurrencies.join(', ')} 환율 자료가 없어 브리프의 ECB 2026-12-18 교차환율을 임시 적용했습니다.` : '수집한 환율을 적용했습니다. 카드사의 결제 환율과 수수료는 다릅니다.'
  };
}

function passengerPrices(row) {
  const explicit = row.per_passenger ?? row.passenger_prices ?? row.fare_breakdown ?? row.flight?.per_passenger ?? {};
  const prices = {};
  for (const type of ['adult', 'child', 'infant']) {
    const entry = explicit[type] ?? row[`${type}_price`] ?? row[`${type}_fare`];
    const amount = number(typeof entry === 'object' && entry ? entry.amount ?? entry.total ?? entry.price : entry);
    if (amount !== null) prices[type] = amount;
  }
  // The collector recorded Cathay's adult subtotal and each child's price explicitly.
  const notes = `${row.notes ?? ''} ${row.raw_snippet ?? ''}`;
  const adultSubtotal = notes.match(/성인\s*(?:2명\s*)?(?:합계|소계)\s*([\d,]+)원/);
  const child = notes.match(/소아\s*([\d,]+)원/) ?? notes.match(/KRW\s*([\d,]+)\s*당 어린이/);
  if (adultSubtotal && prices.adult === undefined) prices.adult = number(adultSubtotal[1]) / 2;
  if (child && prices.child === undefined) prices.child = number(child[1]);
  return prices;
}

function ticketPrices(row) {
  const values = row.ticket_prices ?? row.ticket?.prices ?? row.ticket ?? row.tickets ?? row.age_prices ?? row.prices ?? row.price_breakdown ?? {};
  const output = {};
  for (const [key, aliases] of Object.entries({ adult: ['adult', 'adult_12_plus', 'adult_12plus'], child: ['child', 'child_3_11'], under3: ['under3', 'under_3', 'infant'] })) {
    const value = aliases.map((name) => values[name] ?? row[`${name}_price`] ?? row[`${name}_amount`]).find((item) => item !== undefined);
    const amount = number(typeof value === 'object' && value ? value.amount ?? value.price ?? value.total : value);
    if (amount !== null) output[key] = amount;
  }
  // Some passes store one age band per row rather than a family total.
  const ageKey = `${row.item_key ?? ''} ${row.ticket_type ?? ''} ${row.age_group ?? ''}`.toLowerCase();
  if (/adult|성인/.test(ageKey) && output.adult === undefined) output.adult = number(row.amount_total ?? row.amount);
  if (/child|아동|소아/.test(ageKey) && output.child === undefined) output.child = number(row.amount_total ?? row.amount);
  if (/under.?3|infant|유아/.test(ageKey) && output.under3 === undefined) output.under3 = number(row.amount_total ?? row.amount);
  return output;
}

function ticketPricing(row) {
  const unit = tidy(row.amount_unit_note);
  const values = row.ticket_prices ?? row.ticket ?? {};
  const family = unit.match(/성인\s*(\d+)\s*(?:명)?\s*\+\s*(?:아동|어린이|소아)(?:\([^)]*\))?\s*(\d+)/)
    ?? unit.match(/성인\s*(\d+)\s*(?:명)?\s*\+\s*만\s*\d+세\s*(\d+)/);
  const familyTotal = Boolean(family && /총액|합계|패밀리|가족권|세트/.test(unit));
  const product = `${tidy(values.type ?? row.ticket_type)} ${unit}`;
  const date = values.date ?? row.ticket_date ?? unit.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? null;
  const days = number(values.days ?? row.ticket_days ?? product.match(/(\d+)\s*(?:일|[- ]?days?)/i)?.[1]);
  const tier = tidy(values.tier ?? row.ticket_tier).replace(/^tier\s*/i, '') || null;
  return {
    basis: familyTotal ? 'family_total' : 'age_prices',
    adults: familyTotal ? Number(family[1]) : null,
    children: familyTotal ? Number(family[2]) : null,
    date, days, tier,
    dated: Boolean(date) && bool(values.dated ?? row.dated) !== false && !/미지정|미정|undated|open[- ]?date|오픈\s*티켓/i.test(product),
    unitPriceNote: tidy(values.unit_price_note)
  };
}

function breakfastCoverage(row, notes) {
  if (row.breakfast_coverage) return row.breakfast_coverage;
  if (bool(row.breakfast_included) === false) return 'none';
  if (bool(row.breakfast_included) !== true) return 'unknown';
  if (row.item_key === 'atlantis' && row.site_kind === 'official') return 'all';
  if (row.item_key === 'parkhyatt' && row.site === 'trip_com' && /조식.*무료/.test(notes)) return 'all';
  if (row.breakfast_child_price !== undefined || /6[–~-]11세\s*CNY\s*[\d,]+/.test(notes)) return 'adults_child_extra';
  if (/조식.*(?:4인|성인 2명.*아동 2명)/.test(notes) && !/상충|미확인/.test(notes)) return 'all';
  return 'partial_unknown';
}

function normalizeRow(raw, fx, index) {
  const queryId = raw.query_id ?? raw.queryId ?? String(raw.row_id ?? '').split('_')[0];
  const itemKey = raw.item_key ?? raw.itemKey ?? queryId;
  const site = raw.site ?? 'unknown';
  const observation = raw.site_kind === 'aggregator' || /^google_/.test(site) ? 'listing' : 'seller';
  const status = raw.status ?? 'error';
  const amount = number(raw.amount_total ?? raw.amount);
  const currency = String(raw.currency ?? 'KRW').toUpperCase();
  // These conclusions in the original ticket survey assumed a child under three.
  // Preserve the observed 2+1 price and the actual age-band prices separately.
  const notes = queryId === 'TK-HKDL' ? tidy(raw.notes)
    .replace('P1/P2 유료권은 동일한 성인2+아동1. ', '')
    .replace('P2의 2세는 무료여서 유료 가족권 구성은 P1과 같음. ', '')
    .replace('P1과 P2 유료 인원 동일. ', '') : tidy(raw.notes);
  const flight = raw.flight ?? {};
  const checkedBagLabel = tidy(flight.checked_bag_included);
  let checkedBagIncluded = bool(flight.checked_bag_included);
  if (checkedBagIncluded === null && /불포함|미포함|별도|not included|no checked|^none$/i.test(checkedBagLabel)) checkedBagIncluded = false;
  if (checkedBagIncluded === null && /\d\s*(?:pc|개|x|×)|\d+\s*kg/i.test(checkedBagLabel)) checkedBagIncluded = true;
  const official = raw.site_kind === 'official' || /official/.test(site);
  const roomName = tidy(raw.room_name) || null;
  const pricing = queryId === 'TK-HKDL' ? ticketPricing(raw) : null;
  const budgetExclusionReasons = [];
  if (itemKey.includes('cheapest-nonstop')) budgetExclusionReasons.push('요청한 오전 대형 항공편과 다른 상품, 계산 제외');
  if (status === 'ok' && queryId.startsWith('HT')) {
    if (tidy(raw.occupancy_warning) || bool(raw.occupancy_confirmed) === false || (raw.party === 'P2' && bool(raw.sleeps_4) === false)) {
      budgetExclusionReasons.push('정원 초과 또는 요청 인원 수용 불가, 계산 제외');
    }
    if (itemKey === 'atlantis' && /regal\s*suite/i.test(roomName ?? '')) {
      budgetExclusionReasons.push('Ocean View Queen과 다른 Regal Suite, 최저가 계산 제외');
    }
  }
  if (status === 'ok' && pricing) {
    if (!pricing.dated || pricing.date !== DISNEY_DATE) budgetExclusionReasons.push('12/27 지정일 티켓과 날짜가 다르거나 미확인, 계산 제외');
    if (pricing.days !== 1) budgetExclusionReasons.push('1일권이 아니거나 이용 일수 미확인, 계산 제외');
    if (pricing.basis === 'family_total' && (pricing.adults !== 2 || ![1, 2].includes(pricing.children))) budgetExclusionReasons.push('두 가족의 유료 인원 구성과 다름, 계산 제외');
  }
  const breakfastChildAmount = number(raw.breakfast_child_price ?? notes.match(/6[–~-]11세\s*CNY\s*([\d,]+)/)?.[1]);
  const conditions = [
    `세금 ${bool(raw.taxes_included) === true ? '포함' : bool(raw.taxes_included) === false ? '별도' : '미확인'}`,
    `환불 ${bool(raw.refundable) === true ? '가능, 기한과 수수료 확인' : bool(raw.refundable) === false ? '불가' : '미확인'}`,
    queryId.startsWith('HT') ? `조식 ${bool(raw.breakfast_included) === true ? '포함, 인원 확인' : bool(raw.breakfast_included) === false ? '별도' : '미확인'}` : '',
    tidy(flight.fare_brand), pricing?.basis === 'family_total'
      ? `조회 총액은 성인 ${pricing.adults}명과 아동 ${pricing.children}명 기준` : tidy(raw.amount_unit_note)
  ].filter(Boolean);
  if (queryId.startsWith('HT')) conditions.push('같은 객실인지 미확인');
  if (observation === 'listing') conditions.push('Google 표시, 판매처 재확인 전');
  if (itemKey === 'atlantis' && official && status === 'ok') conditions.push('화면 문구로 확인');
  if (queryId.startsWith('FL')) conditions.push(`위탁 수하물 ${checkedBagIncluded === true ? `포함${checkedBagLabel && checkedBagLabel !== 'true' ? ` (${checkedBagLabel})` : ''}` : checkedBagIncluded === false ? '불포함' : '미확인'}`);
  if (/내통장결제/.test(notes)) conditions.push('내통장결제 할인 조건');
  if (pricing && status === 'ok') conditions.push(`${pricing.date || '날짜 미확인'} / ${pricing.days ?? '미확인'}일권 / ${pricing.tier ? `Tier ${pricing.tier}` : '티어 명칭 미확인'}`);
  conditions.push(...budgetExclusionReasons);
  const eligibleForBudget = status === 'ok' && amount !== null && !budgetExclusionReasons.length && (!queryId.startsWith('FL') || (observation === 'seller' && checkedBagIncluded !== null));
  return {
    rowId: raw.row_id ?? raw.id ?? `row-${index}`, queryId, itemKey, stayId: raw.stay_id ?? (queryId === 'HT-HKDL' ? 'D1' : null), party: raw.party ?? null,
    site, seller: raw.seller ?? SITE[site] ?? site, official, amount, currency,
    amountKRW: status === 'ok' && amount !== null && fx.rates[currency] ? Math.round(amount * fx.rates[currency]) : null,
    status, statusLabel: STATUS[status] ?? status, conditions, roomName, url: safeUrl(raw.url), capturedAt: raw.captured_at ?? null,
    observation, checkedBagIncluded, checkedBagLabel, breakfastIncluded: bool(raw.breakfast_included), breakfastCoverage: breakfastCoverage(raw, notes),
    breakfastChildAmount, breakfastChildCurrency: raw.breakfast_child_currency ?? 'CNY',
    taxesIncluded: bool(raw.taxes_included), refundable: bool(raw.refundable), notes,
    flight: queryId.startsWith('FL') ? { numbers: flight.flight_numbers ?? [], airline: tidy(flight.airline), departure: tidy(flight.dep), arrival: tidy(flight.arr), duration: tidy(flight.duration), fareBrand: tidy(flight.fare_brand) } : null,
    passengerPrices: passengerPrices(raw), ticketPrices: queryId === 'TK-HKDL' ? ticketPrices(raw) : {},
    ticketPricing: pricing,
    infantParty: raw.infant === true || raw.infant_count > 0 || /(?:^|_)infant(?:_|$)/i.test(raw.row_id ?? ''),
    budgetExclusionReasons, eligibleForBudget, lowestForItem: false
  };
}

export function normalizeRows(rawRows, fx) {
  const rows = [];
  // A later observation of the exact row id replaces its earlier snapshot.
  const latest = new Map();
  rawRows.forEach((row, index) => latest.set(row.row_id ?? row.id ?? `row-${index}`, row));
  for (const [index, raw] of [...latest.values()].entries()) {
    const row = normalizeRow(raw, fx, index);
    rows.push(row);
    const seen = new Set();
    for (const [offerIndex, offer] of (raw.listed_offers ?? []).entries()) {
      const amount = number(offer.amount ?? offer.amount_total);
      const seller = tidy(offer.seller ?? offer.site);
      const currency = String(offer.currency ?? row.currency).toUpperCase();
      const key = `${seller}|${amount}|${currency}|${offer.room_name ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const official = offer.official === true || /공식|official|산둥항공|shandong|cathay|캐세이|홍콩 익스프레스|hk express|대한항공|korean air/i.test(seller) || Boolean(PROPERTY_MATCH[row.itemKey]?.test(seller));
      const conditions = [...row.conditions.filter((text) => !/^조식/.test(text)), tidy(offer.note)].filter(Boolean);
      const breakfastIncluded = /조식 포함|breakfast included/i.test(offer.note ?? '') ? true : row.breakfastIncluded;
      const roomName = tidy(offer.room_name) || row.roomName;
      const budgetExclusionReasons = [...row.budgetExclusionReasons];
      if (row.itemKey === 'atlantis' && /regal\s*suite/i.test(roomName ?? '') && !budgetExclusionReasons.some((reason) => reason.includes('Regal Suite'))) {
        const reason = 'Ocean View Queen과 다른 Regal Suite, 최저가 계산 제외';
        budgetExclusionReasons.push(reason); conditions.push(reason);
      }
      if (row.queryId.startsWith('HT')) conditions.push(`조식 ${breakfastIncluded === true ? '포함 표시, 인원 미확인' : '미확인'}`);
      if (/Teaflight/i.test(seller)) conditions.push('판매처와 수하물 조건 미확인, 계산에서 제외');
      rows.push({ ...row, rowId: `${row.rowId}__offer_${offerIndex}`, seller, official, amount, currency,
        amountKRW: amount !== null && fx.rates[currency] ? Math.round(amount * fx.rates[currency]) : null,
        url: safeUrl(offer.url) || row.url, conditions, roomName, breakfastIncluded, budgetExclusionReasons,
        notes: [tidy(offer.note), row.notes].filter(Boolean).join(' '), observation: 'listing',
        eligibleForBudget: row.status === 'ok' && amount !== null && !row.queryId.startsWith('FL') && !budgetExclusionReasons.length,
        parentRowId: row.rowId
      });
    }
    if (row.observation === 'listing' && raw.listed_offers?.length) {
      const matching = rows.find((offer) => offer.parentRowId === row.rowId && offer.amount === row.amount && offer.currency === row.currency);
      if (matching) {
        // Keep the original observation, with the matched seller's conditions, when its offer is collapsed below.
        for (const key of ['seller', 'official', 'conditions', 'roomName', 'breakfastIncluded', 'notes', 'budgetExclusionReasons', 'eligibleForBudget']) row[key] = matching[key];
      }
    }
  }
  const deduplicated = new Map();
  const rank = (row) => row.observation === 'seller' ? 2 : row.parentRowId ? 0 : 1;
  for (const row of rows) {
    const seller = tidy(row.seller).replace(/\s*\(검색 최저 표시\)\s*$/, '').toLowerCase();
    const key = row.status !== 'ok' || row.amount === null ? row.rowId
      : JSON.stringify([row.queryId, row.itemKey, row.stayId, row.party, row.infantParty, seller, row.currency, row.amount]);
    const previous = deduplicated.get(key);
    if (!previous || rank(row) > rank(previous) || (rank(row) === rank(previous) && String(row.capturedAt) > String(previous.capturedAt))) deduplicated.set(key, row);
  }
  const uniqueRows = [...deduplicated.values()];
  const officialTiers = uniqueRows.filter((row) => row.queryId === 'TK-HKDL' && row.official && row.observation === 'seller' && row.eligibleForBudget).map((row) => row.ticketPricing.tier).filter(Boolean);
  for (const row of uniqueRows) {
    if (row.ticketPricing?.tier && officialTiers.length && !officialTiers.includes(row.ticketPricing.tier)) {
      const reason = '같은 날짜의 공식 티켓과 티어가 다름, 계산 제외';
      row.budgetExclusionReasons.push(reason); row.conditions.push(reason); row.eligibleForBudget = false;
    }
    const sameItem = uniqueRows.filter((other) => other.queryId === row.queryId && other.itemKey === row.itemKey && other.stayId === row.stayId && other.party === row.party && other.infantParty === row.infantParty && other.amountKRW !== null && other.status === 'ok');
    row.lowestForItem = row.status === 'ok' && row.amountKRW !== null && row.amountKRW === Math.min(...sameItem.map((other) => other.amountKRW));
  }
  return uniqueRows;
}

export function buildData(rawRows, fxInput = null, queries = {}) {
  const fx = normalizeFx(fxInput);
  const rows = normalizeRows(rawRows, fx);
  const properties = queries.hotels?.find((item) => item.id === 'HT-SANYA')?.properties ?? Object.keys(HOTEL_NAMES).map((key) => ({ key, name: HOTEL_NAMES[key] }));
  return {
    schemaVersion: 1, generatedAt: new Date().toISOString(), capturedAt: rows.map((row) => row.capturedAt).filter(Boolean).sort().at(-1) ?? null,
    fx, hotels: properties.map((hotel) => ({ key: hotel.key, name: HOTEL_NAMES[hotel.key] ?? hotel.name, englishName: hotel.name, official: safeUrl(hotel.official) })),
    disneyHotels: [{ key: 'explorers', name: '디즈니 익스플로러스 로지', official: 'https://www.hongkongdisneyland.com/hotels/disney-explorers-lodge/' }, { key: 'hollywood', name: '디즈니 할리우드 호텔', official: 'https://www.hongkongdisneyland.com/hotels/disneys-hollywood-hotel/' }],
    parties: { P1: { label: '우리 가족', adults: 2, children: [6] }, P2: { label: '김윤중 님 가족', adults: 2, children: [7, 4] } },
    rows,
    estimates: {
      sourceLabel: '추정 근거', sourceUrl: FACTS_URL, capturedAt: '2026-12-19',
      hotelNightlyKRW: { atlantis: [453000, 476000, 475000, 539000], mandarin: [448000, 448000, 501000, 590000], ritz: [487000, 487000, 562000, 633000], rosewood: [676000, 589000, 628000, 1566000], parkhyatt: [960000, 1007000, 1007000, 1330000] },
      disneyHotelUSD: { explorers: 725, hollywood: 628 }, disneyHotelSource: 'https://traveldeals.com/stays/hong-kong/disney-explorers-lodge',
      disneyTicketHKD: { lowest: { adult: 849, child: 639 }, official: { adult: 939, child: 705 }, under3: 0 },
      disneyTicketSource: 'https://ropedropplanner.com/hkdl/ticket-prices',
      mealsCNY: { basic: 924, comfortable: 1336 }, breakfastCNY: { basic: 650, comfortable: 900 },
      disneyMealHKD: { adult: 190, child: 125 }, transfers: { sanyaCNY: { basic: 150, comfortable: 450 }, sanyaVanCNY: 550, hongkongHKD: 160 },
      insuranceKRW: { basic: { adult: 25800, child: 17800 }, comfortable: { adult: 28800, child: 19400 } },
      galaUSD: { atlantis: { adult: 97, child: 49 }, ritz: { adult: 168, child: 57 } },
      galaSource: 'https://kompastour.com/ge/eng/important/china/doplaty_za_obyazatelnye_uzhiny/',
      baggageHKD: 310, baggageSource: 'https://www.hkexpress.com/en-HK/plan-your-trip/baggage/checked-baggage',
      hkInfantHKD: 280, hkInfantSource: 'https://www.hkexpress.com/en-hk/travel-help/fees-and-surcharges'
    },
    collection: { rawRows: rawRows.length, normalizedRows: rows.length, failedRows: rows.filter((row) => row.status !== 'ok').length, note: '조회에 실패한 행을 보존했습니다. 표에 없는 사이트는 조회 완료를 뜻하지 않습니다.' }
  };
}

export function parseJSONL(text) {
  return text.split(/\r?\n/).flatMap((line, index) => {
    if (!line.trim()) return [];
    try { return [JSON.parse(line)]; } catch (error) { throw new Error(`prices.jsonl ${index + 1}행을 읽지 못했습니다: ${error.message}`); }
  });
}

export async function buildFromFiles(directory = new URL('../', import.meta.url)) {
  const base = directory instanceof URL ? directory : pathToFileURL(`${resolve(directory)}/`);
  const rows = parseJSONL(await readFile(new URL('research/prices.jsonl', base), 'utf8'));
  const optional = async (name) => {
    try { return JSON.parse(await readFile(new URL(`research/${name}`, base), 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  };
  const [fx, queries] = await Promise.all([optional('fx.json'), optional('queries.json')]);
  const data = buildData(rows, fx, queries ?? {});
  await mkdir(new URL('data/', base), { recursive: true });
  await writeFile(new URL('data/prices.json', base), `${JSON.stringify(data, null, 2)}\n`);
  return data;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = await buildFromFiles();
  console.log(`가격 자료 ${data.collection.rawRows}행 → 비교 자료 ${data.rows.length}행. 환율: ${data.fx.fallback ? '명시된 임시 환율 포함' : '수집 환율'}.`);
}
