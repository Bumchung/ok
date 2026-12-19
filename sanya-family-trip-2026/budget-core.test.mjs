import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildData, buildFromFiles, normalizeFx, parseJSONL, FALLBACK_FX } from './tools/build-data.mjs';
import { DEFAULT_TRIP, TRIP_HOTELS, stayPlan, withCnyRate, calculateBudget, compareRoutes, priceRange, selectPrice, ritzRoomPriceGap, MISSING_PRICE } from './budget-core.mjs';

const fixture = parseJSONL(await readFile(new URL('tests/fixtures/base.jsonl', import.meta.url), 'utf8'));
const secondPass = parseJSONL(await readFile(new URL('tests/fixtures/second-pass.jsonl', import.meta.url), 'utf8'));
const ticketPackages = parseJSONL(await readFile(new URL('tests/fixtures/ticket-packages.jsonl', import.meta.url), 'utf8'));
const duplicateOffers = parseJSONL(await readFile(new URL('tests/fixtures/duplicate-offers.jsonl', import.meta.url), 'utf8'));
const familyRooms = parseJSONL(await readFile(new URL('tests/fixtures/family-rooms.jsonl', import.meta.url), 'utf8'));
const fixtureFx = { rates: { KRW: 1, CNY: 100, HKD: 10, USD: 1000 }, date: '2026-12-19', source_url: 'https://example.com/fx' };
const data = buildData(fixture, fixtureFx);
const line = (budget, id, party = 'P1') => budget.families[party].lines.find((item) => item.id === id);

test('route switch uses the right stay and adds Disney only on the Hong Kong route', () => {
  const direct = calculateBudget(data);
  const hk = calculateBudget(data, { route: 'HK' });
  assert.equal(direct.nights, 5);
  assert.equal(hk.nights, 4);
  assert.equal(line(direct, 'sanya-hotel').amount, 10000);
  assert.equal(line(hk, 'sanya-hotel').amount, 8000);
  assert.equal(direct.families.P1.lines.filter((item) => item.id.startsWith('FL-')).length, 1);
  assert.equal(hk.families.P1.lines.filter((item) => item.id.startsWith('FL-')).length, 3);
  assert.equal(line(direct, 'disney-hotel'), undefined);
  assert.ok(line(hk, 'disney-hotel').amount > 0);
  assert.ok(line(hk, 'disney-tickets').amount > 0);
  assert.notEqual(hk.total, direct.total);
});

test('legacy infant links cannot switch a seven- and four-year-old to lap fares', () => {
  assert.deepEqual(data.parties.P1.children, [6]);
  assert.deepEqual(data.parties.P2.children, [7, 4]);
  for (const route of ['DIRECT', 'HK']) for (const basis of ['lowest', 'official']) {
    const budget = calculateBudget(data, { route, basis });
    assert.deepEqual(calculateBudget(data, { route, basis, infant: true }), budget);
    for (const flight of budget.families.P2.lines.filter(item => item.id.startsWith('FL-'))) {
      assert.equal(flight.amount, basis === 'lowest' ? 4000 : 4800);
      assert.ok(!data.rows.find(row => row.rowId === flight.rowId).infantParty);
    }
  }
});

test('Hong Kong meal and ticket allowances count both children even without a dated offer', () => {
  for (const basis of ['lowest', 'official']) {
    const hk = calculateBudget(data, { route: 'HK', basis });
    const prices = data.estimates.disneyTicketHKD[basis];
    for (const [party, children] of [['P1', 1], ['P2', 2]]) {
      const ticket = line(hk, 'disney-tickets', party);
      assert.equal(ticket.missingPrice, true);
      assert.equal(ticket.amount, (prices.adult * 2 + prices.child * children) * fixtureFx.rates.HKD);
      assert.ok(ticket.notes[0].includes(`아동 ${children}명`));
    }
    assert.equal(line(hk, 'meals', 'P2').amount - line(hk, 'meals').amount, data.estimates.disneyMealHKD.child * fixtureFx.rates.HKD);
  }
});

test('gala estimates apply the age 6-11 price to the older child and disclose the unpriced four-year-old', () => {
  const gala = calculateBudget(data, { gala: true });
  for (const party of ['P1', 'P2']) assert.equal(line(gala, 'gala', party).amount, (97 * 2 + 49) * fixtureFx.rates.USD);
  assert.match(line(gala, 'gala', 'P2').notes.join(' '), /7살.*4살/);
  assert.doesNotMatch(line(gala, 'gala', 'P1').notes.join(' '), /4살/);
});

test('basis switch selects direct official prices and preserves their room identity', () => {
  const lowest = calculateBudget(data);
  const official = calculateBudget(data, { basis: 'official' });
  assert.equal(line(lowest, 'FL-DIRECT-RT').amount, 3000);
  assert.equal(line(official, 'FL-DIRECT-RT').amount, 3600);
  assert.equal(line(official, 'sanya-hotel').amount, 12000);
  assert.equal(line(official, 'sanya-hotel').roomName, 'Family fixture room');
  assert.ok(official.total > lowest.total);
});

test('family views and all itemized lines reconcile to the same two-family total', () => {
  for (const route of ['DIRECT', 'HK']) {
    const p1 = calculateBudget(data, { route, view: 'P1' });
    const p2 = calculateBudget(data, { route, view: 'P2' });
    const total = calculateBudget(data, { route, view: 'total' });
    assert.equal(total.total, p1.total + p2.total);
    assert.equal(total.total, total.lines.reduce((value, item) => value + item.amount, 0));
    assert.ok(p1.lines.every((item) => item.party === 'P1'));
    assert.ok(p2.lines.every((item) => item.party === 'P2'));
  }
});

test('a missing official hotel price uses a labeled fallback with its source amount', () => {
  const rows = fixture.filter((row) => !(row.query_id === 'HT-SANYA' && row.item_key === 'atlantis' && row.site_kind === 'official'));
  const fallback = line(calculateBudget(buildData(rows, fixtureFx), { basis: 'official' }), 'sanya-hotel');
  assert.equal(fallback.amount, 10000);
  assert.equal(fallback.missingPrice, true);
  assert.equal(fallback.estimate, true);
  assert.ok(fallback.notes.some((note) => note.includes(MISSING_PRICE) && note.includes('10,000')));
  assert.match(fallback.sourceUrl, /^https:/);
});

test('P2 hotel reuse is disclosed, and new P1 official rows replace only that estimate', () => {
  const old = calculateBudget(data, { basis: 'official' });
  assert.ok(line(old, 'sanya-hotel').notes.some((note) => note.includes('4인 기준 값을 그대로 씀')));
  const newer = calculateBudget(buildData([...fixture, ...secondPass], fixtureFx), { basis: 'official' });
  assert.equal(line(newer, 'sanya-hotel').amount, 11000);
  assert.ok(!line(newer, 'sanya-hotel').notes.some((note) => note.includes('4인 기준 값을 그대로 씀')));
  assert.equal(line(newer, 'sanya-hotel', 'P2').amount, line(old, 'sanya-hotel', 'P2').amount);
});

test('second collection pass consumes Disney age prices, both hotels, and Agoda rows', () => {
  const newerData = buildData([...fixture, ...secondPass], fixtureFx);
  const explorers = calculateBudget(newerData, { route: 'HK', disneyHotel: 'explorers' });
  const hollywood = calculateBudget(newerData, { route: 'HK', disneyHotel: 'hollywood' });
  assert.equal(line(explorers, 'disney-hotel').amount, 2000);
  assert.equal(line(hollywood, 'disney-hotel').amount, 1500);
  assert.equal(line(explorers, 'disney-tickets').amount, (80 * 2 + 73) * fixtureFx.rates.HKD);
  assert.equal(line(explorers, 'disney-tickets', 'P2').amount, (80 * 2 + 73 * 2) * fixtureFx.rates.HKD);
  assert.equal(line(explorers, 'disney-tickets').estimate, false);
  assert.equal(line(explorers, 'sanya-hotel').amount, 7000);
});

test('an explicit discounted family-ticket total takes precedence over separate unit search prices', () => {
  const ticketData = buildData([...fixture, ...ticketPackages], fixtureFx);
  const lowest = calculateBudget(ticketData, { route: 'HK' });
  const official = calculateBudget(ticketData, { route: 'HK', basis: 'official' });
  const collected = line(lowest, 'disney-tickets');
  assert.equal(collected.amount, 180);
  assert.equal(collected.estimate, false);
  assert.equal(collected.rowId, 'TK-HKDL_both_trip_com');
  assert.ok(collected.notes.some((note) => note.includes('가족권 총액')));
  assert.equal(line(official, 'disney-tickets').amount, 260);
  // Only the second row has matching standalone prices for the same date and tier.
  for (const budget of [lowest, official]) {
    const family = line(budget, 'disney-tickets', 'P2');
    assert.equal(family.amount, 100 * 2 + 60 * 2);
    assert.equal(family.estimate, true);
    assert.equal(family.rowId, 'TK-HKDL_both_official');
    assert.match(family.notes[0], /아동 2명/);
    assert.doesNotMatch(family.notes.join(' '), /2세 무료|아동 1명/);
  }
});

test('a quoted two-child ticket bundle applies to P2 only, never to the three-person family', () => {
  const four = { ...ticketPackages[0], row_id: 'family-of-four', amount_total: 210,
    amount_unit_note: '2026-12-27 지정일 1일권 성인2+아동2 총액' };
  const budget = calculateBudget(buildData([...fixture, ...ticketPackages, four], fixtureFx), { route: 'HK' });
  assert.equal(line(budget, 'disney-tickets').amount, 180);
  assert.equal(line(budget, 'disney-tickets', 'P2').amount, 210);
  assert.equal(line(budget, 'disney-tickets', 'P2').estimate, false);
});

test('dated Hong Kong ticket prices are applied to each family size and prior four-person rooms are estimates', async () => {
  const real = JSON.parse(await readFile(new URL('data/prices.json', import.meta.url), 'utf8'));
  assert.deepEqual(real.parties.P2.children, [7, 4]);
  for (const basis of ['lowest', 'official']) {
    const hk = calculateBudget(real, { ...DEFAULT_TRIP, route: 'HK', basis });
    const ticket = line(hk, 'disney-tickets', 'P2');
    const expected = basis === 'lowest' ? 133912 * 2 + 100855 * 2 : Math.round((849 * 2 + 639 * 2) * real.fx.rates.HKD);
    assert.equal(ticket.amount, expected);
    assert.equal(ticket.estimate, true);
    assert.match(ticket.notes[0], /성인 2명.*아동 2명/);
    assert.doesNotMatch(ticket.notes.join(' '), /아동 1명|2세 무료/);
    for (const id of ['disney-hotel', 'sanya-hotel', 'sanya-hotel-2']) {
      const hotel = line(hk, id, 'P2');
      assert.ok(hotel.estimate);
      assert.match(hotel.notes.join(' '), /예약 전에 7살과 4살/);
    }
  }
});

test('an age-band ticket amount is multiplied by party counts rather than treated as a family total', () => {
  const units = [
    { ...ticketPackages[0], row_id: 'TK-HKDL_adult', item_key: 'adult', party: 'both', amount_total: 90, amount_unit_note: '성인 1명 입장권', ticket_prices: { date: '2026-12-27', days: 1, under_3: 0 } },
    { ...ticketPackages[0], row_id: 'TK-HKDL_child', item_key: 'child', party: 'both', amount_total: 50, amount_unit_note: '아동 1명 입장권', ticket_prices: { date: '2026-12-27', days: 1, under_3: 0 } }
  ];
  const budget = calculateBudget(buildData([...fixture, ...units], fixtureFx), { route: 'HK' });
  assert.equal(line(budget, 'disney-tickets').amount, 90 * 2 + 50);
  assert.equal(line(budget, 'disney-tickets', 'P2').amount, 90 * 2 + 50 * 2);
});

test('official basis keeps the P1 quote even at a higher price; lowest basis takes the cheaper P2 quote and discloses it', () => {
  const newerData = buildData([...fixture, ...secondPass], fixtureFx);
  const lowest = line(calculateBudget(newerData), 'sanya-hotel');
  const p2Lowest = line(calculateBudget(newerData), 'sanya-hotel', 'P2');
  assert.equal(lowest.amount, Math.min(11000, p2Lowest.amount));
  if (p2Lowest.amount < 11000) assert.ok(lowest.notes.some((note) => note.includes('4인 기준 값을 그대로 씀')));
  assert.equal(line(calculateBudget(newerData, { basis: 'official' }), 'sanya-hotel').amount, 11000);
  assert.ok(!line(calculateBudget(newerData, { basis: 'official' }), 'sanya-hotel').notes.some((note) => note.includes('4인 기준 값을 그대로 씀')));
  const equalP1 = { ...secondPass[0], amount_total: 10000 };
  const tied = line(calculateBudget(buildData([...fixture, equalP1], fixtureFx)), 'sanya-hotel');
  assert.ok(!tied.notes.some((note) => note.includes('4인 기준 값을 그대로 씀')));
});

test('Google duplicate offers keep one lowest listing and prefer the seller page at equal price', () => {
  const normalized = buildData(duplicateOffers, fixtureFx);
  const good = normalized.rows.filter((row) => row.status === 'ok');
  assert.equal(good.length, 3);
  assert.equal(good.filter((row) => /Teaflight/.test(row.seller)).length, 1);
  assert.equal(good.find((row) => /Teaflight/.test(row.seller)).rowId, 'google-lowest');
  assert.equal(good.find((row) => row.seller === 'Trip.com' && row.amount === 3000).rowId, 'seller-trip');
  assert.equal(good.find((row) => row.seller === 'Trip.com' && row.amount === 3400).observation, 'listing');
  assert.equal(normalized.rows.filter((row) => row.status === 'blocked').length, 2);
  const hotel = fixture.find((row) => row.query_id === 'HT-SANYA');
  const groups = [hotel, { ...hotel, row_id: 'other-stay', stay_id: 'S4' }, { ...hotel, row_id: 'other-party', party: 'P1' }, { ...hotel, row_id: 'other-hotel', item_key: 'ritz' }];
  assert.equal(buildData(groups, fixtureFx).rows.length, groups.length);
});

test('hotel occupancy warnings and Atlantis Regal Suites cannot enter either budget basis', () => {
  const sample = fixture.find((row) => row.query_id === 'HT-SANYA');
  const unsafe = [
    { ...sample, row_id: 'ritz-over-capacity', item_key: 'ritz', site: 'agoda_kr', amount_total: 1, sleeps_4: false, occupancy_warning: '객실 최대 인원이 초과되었습니다.' },
    { ...sample, row_id: 'rosewood-over-capacity', item_key: 'rosewood', site: 'agoda_kr', amount_total: 1, occupancy_confirmed: false },
    { ...sample, row_id: 'mandarin-over-capacity', item_key: 'mandarin', site: 'agoda_kr', amount_total: 1, sleeps_4: false },
    { ...sample, row_id: 'atlantis-regal', site: 'agoda_kr', amount_total: 1, room_name: 'Regal Suite (161m²)', sleeps_4: true }
  ];
  const normalized = buildData([...fixture, ...unsafe], fixtureFx);
  for (const raw of unsafe) {
    const row = normalized.rows.find((item) => item.rowId === raw.row_id);
    assert.equal(row.eligibleForBudget, false);
    assert.ok(row.conditions.some((condition) => /계산 제외/.test(condition)));
    for (const basis of ['lowest', 'official']) {
      assert.notEqual(line(calculateBudget(normalized, { hotel: raw.item_key, basis }), 'sanya-hotel', 'P2').rowId, raw.row_id);
    }
  }
});

test('undated, multi-day, different-tier and different-party tickets remain visible but cannot lower the budget', () => {
  const official = { ...ticketPackages[1], ticket_prices: { ...ticketPackages[1].ticket_prices, date: '2026-12-27', days: 1, tier: 4 } };
  const altered = [
    { row_id: 'undated-ticket', amount_unit_note: '날짜 미지정 1일권 성인2+아동1 총액', ticket_prices: { date: null, days: 1 } },
    { row_id: 'wrong-day-ticket', ticket_prices: { date: '2026-12-28', days: 1 } },
    { row_id: 'two-day-ticket', ticket_prices: { date: '2026-12-27', days: 2 } },
    { row_id: 'wrong-tier-ticket', ticket_prices: { date: '2026-12-27', days: 1, tier: 1 } },
    { row_id: 'wrong-party-ticket', amount_unit_note: '2026-12-27 지정일 1일권 성인2+아동3 총액' }
  ].map((change) => ({ ...ticketPackages[0], amount_total: 1, ...change }));
  const normalized = buildData([...fixture, official, ...altered], fixtureFx);
  for (const row of normalized.rows.filter((row) => altered.some((raw) => raw.row_id === row.rowId))) {
    assert.equal(row.eligibleForBudget, false, row.rowId);
    assert.ok(row.conditions.some((condition) => /계산 제외/.test(condition)), row.rowId);
  }
  for (const basis of ['lowest', 'official']) {
    const budget = calculateBudget(normalized, { route: 'HK', basis });
    assert.equal(line(budget, 'disney-tickets').amount, official.amount_total);
    assert.equal(line(budget, 'disney-tickets', 'P2').amount, 100 * 2 + 60 * 2);
  }
});

test('ticket quotes are not reused for a different party or assembled across different tiers', () => {
  const p1Only = { ...ticketPackages[0], party: 'P1' };
  const partyData = buildData([...fixture, p1Only, ticketPackages[1]], fixtureFx);
  const budget = calculateBudget(partyData, { route: 'HK' });
  assert.equal(line(budget, 'disney-tickets').rowId, p1Only.row_id);
  assert.equal(line(budget, 'disney-tickets', 'P2').rowId, ticketPackages[1].row_id);
  const adult = { ...p1Only, row_id: 'adult-tier-4', item_key: 'adult', amount_unit_note: '성인 1명 입장권', ticket_prices: { adult: 1, date: '2026-12-27', days: 1, tier: 4 } };
  const child = { ...p1Only, row_id: 'child-tier-1', item_key: 'child', amount_unit_note: '아동 1명 입장권', ticket_prices: { child_3_11: 1, date: '2026-12-27', days: 1, tier: 1 } };
  const unmatched = line(calculateBudget(buildData([...fixture, adult, child], fixtureFx), { route: 'HK' }), 'disney-tickets');
  assert.equal(unmatched.missingPrice, true);
});

test('different observed family rooms are explained, and Ritz gaps use exact official stays and current FX', () => {
  const normalized = buildData([...fixture, ...familyRooms], fixtureFx);
  for (const route of ['DIRECT', 'HK']) {
    const gap = ritzRoomPriceGap(normalized, route);
    assert.equal(gap.stayId, route === 'DIRECT' ? 'S5' : 'S4');
    assert.equal(gap.gapKRW, Math.round(gap.suite.amount * fixtureFx.rates.CNY) - Math.round(gap.standard.amount * fixtureFx.rates.CNY));
    const changedFx = { rates: { ...fixtureFx.rates, CNY: fixtureFx.rates.CNY * 2 } };
    assert.equal(ritzRoomPriceGap(buildData(familyRooms, changedFx), route).gapKRW, gap.gapKRW * 2);
    for (const hotel of ['ritz', 'edition']) for (const basis of ['lowest', 'official']) {
      const budget = calculateBudget(normalized, { route, hotel, basis });
      assert.match(line(budget, 'sanya-hotel', 'P2').roomDifferenceNote, /4인으로 조회된 2베드룸/);
      assert.equal(line(budget, 'sanya-hotel').roomDifferenceNote, undefined);
      assert.ok(!line(budget, 'sanya-hotel').notes.some((note) => note.includes('4인 기준 값을 그대로 씀')));
    }
  }
  assert.equal(ritzRoomPriceGap(buildData(familyRooms.filter((row) => row.party !== 'P1'), fixtureFx)), null);
  assert.equal(ritzRoomPriceGap(buildData(familyRooms.filter((row) => row.stay_id !== 'S4'), fixtureFx), 'HK'), null);
  assert.doesNotMatch(line(calculateBudget(data), 'sanya-hotel', 'P2').roomDifferenceNote ?? '', /2베드룸/);
});

test('real data: Ritz lowest basis is not cheaper for the 4-person family than the 3-person family, and the 4-person standard room carries the occupancy caveat', async () => {
  const real = JSON.parse(await readFile(new URL('data/prices.json', import.meta.url), 'utf8'));
  for (const route of ['DIRECT', 'HK']) {
    const budget = calculateBudget(real, { route, hotel: 'ritz', basis: 'lowest' });
    const p1 = line(budget, 'sanya-hotel', 'P1');
    const p2 = line(budget, 'sanya-hotel', 'P2');
    assert.ok(p1.amount <= p2.amount, `${route}: P1 ${p1.amount} > P2 ${p2.amount}`);
    if (!/스위트|suite/i.test(p2.roomName ?? '')) assert.match(p2.roomDifferenceNote ?? '', /최대 3명.*7살.*4살/);
  }
  const atlantis = calculateBudget(real, { hotel: 'atlantis', basis: 'lowest' });
  assert.equal(line(atlantis, 'sanya-hotel', 'P2').roomDifferenceNote, undefined, 'Atlantis official room is a confirmed 4-person room');
});

test('failed observations and unknown-room conditions are retained, never turned into zero prices', () => {
  for (const status of ['blocked', 'no_availability', 'error', 'not_listed']) {
    const row = data.rows.find((item) => item.status === status);
    assert.ok(row);
    assert.equal(row.amountKRW, null);
    assert.equal(row.eligibleForBudget, false);
  }
  assert.equal(data.rows.find((item) => item.status === 'blocked').statusLabel, '막힘');
  assert.ok(data.rows.filter((row) => row.queryId === 'HT-SANYA').every((row) => row.conditions.includes('같은 객실인지 미확인')));
});

test('unknown airfare sellers stay in the evidence table but do not undercut verified flight quotes', () => {
  const teaflight = data.rows.find((row) => row.seller === 'Teaflight');
  assert.equal(teaflight.amountKRW, 200);
  assert.equal(teaflight.lowestForItem, true);
  assert.equal(teaflight.eligibleForBudget, false);
  assert.equal(selectPrice(data, { queryId: 'FL-DIRECT-RT', itemKey: 'FL-DIRECT-RT', party: 'P1', basis: 'lowest' }).amountKRW, 3000);
});

test('a late-night cheapest nonstop alternative cannot replace the required morning full-service flight', () => {
  const alternative = { ...fixture.find((row) => row.query_id === 'FL-HK-ICN-HKG'), row_id: 'cheapest-night', item_key: 'FL-HK-ICN-HKG-cheapest-nonstop', amount_total: 1 };
  const budget = calculateBudget(buildData([...fixture, alternative], fixtureFx), { route: 'HK' });
  assert.equal(line(budget, 'FL-HK-ICN-HKG').amount, 3000);
});

test('included family breakfasts and checked bags are not counted twice', () => {
  const included = calculateBudget(data, { breakfast: true });
  const off = calculateBudget(data, { breakfast: false });
  assert.equal(line(included, 'meals').amount, line(off, 'meals').amount);
  assert.equal(line(included, 'baggage').amount, 0);
  const unknownRows = fixture.map((row) => row.query_id === 'HT-SANYA' ? { ...row, breakfast_included: 'unknown', breakfast_coverage: 'unknown' } : row);
  const unknownData = buildData(unknownRows, fixtureFx);
  assert.ok(line(calculateBudget(unknownData, { breakfast: false }), 'meals').amount > line(calculateBudget(unknownData), 'meals').amount);
  const bagIncludedRows = fixture.map((row) => row.query_id === 'FL-HK-HKG-SYX' ? { ...row, flight: { ...row.flight, checked_bag_included: '1pc x 20kg/person' } } : row);
  assert.equal(line(calculateBudget(buildData(bagIncludedRows, fixtureFx), { route: 'HK' }), 'baggage').amount, 0);
});

test('food level changes food only, with fixed transfer and insurance assumptions', () => {
  const basic = calculateBudget(data, { route: 'HK' });
  const comfortable = calculateBudget(data, { route: 'HK', meals: 'comfortable' });
  assert.ok(line(comfortable, 'meals').amount > line(basic, 'meals').amount);
  for (const item of basic.families.P1.lines.filter((item) => item.id !== 'meals')) assert.equal(line(comfortable, item.id).amount, item.amount);
});

test('recorded child breakfast supplements are taken from fresh data', () => {
  const withoutBreakfast = fixture.map((row) => row.query_id === 'HT-SANYA' ? { ...row, breakfast_coverage: 'all' } : row);
  const withSupplement = withoutBreakfast.map((row) => row.query_id === 'HT-SANYA' ? { ...row, breakfast_coverage: 'adults_child_extra', breakfast_child_price: 200, breakfast_child_currency: 'CNY' } : row);
  const included = calculateBudget(buildData(withoutBreakfast, fixtureFx));
  const extra = calculateBudget(buildData(withSupplement, fixtureFx));
  for (const [party, age] of [['P1', 6], ['P2', 7]]) {
    assert.equal(line(extra, 'meals', party).amount - line(included, 'meals', party).amount, 200 * 5 * fixtureFx.rates.CNY);
    assert.ok(line(extra, 'meals', party).notes.some(note => note.includes(`${age}살`)));
  }
});

test('confirmed breakfast exclusion cannot be overwritten by the included assumption toggle', () => {
  const excluded = fixture.map((row) => row.query_id === 'HT-SANYA' ? { ...row, breakfast_included: false, breakfast_coverage: 'none' } : row);
  const excludedData = buildData(excluded, fixtureFx);
  const assumedIncluded = calculateBudget(excludedData, { breakfast: true });
  const separate = calculateBudget(excludedData, { breakfast: false });
  assert.equal(line(assumedIncluded, 'meals').amount, line(separate, 'meals').amount);
  assert.ok(line(assumedIncluded, 'meals').amount > line(calculateBudget(data), 'meals').amount);
  assert.ok(line(assumedIncluded, 'meals').notes.some((note) => note.includes('조식 불포함')));
});

test('textual baggage uncertainty does not falsely imply an included allowance', () => {
  const uncertain = fixture.map((row) => row.query_id === 'FL-HK-HKG-SYX' ? { ...row, flight: { ...row.flight, checked_bag_included: 'details unavailable' } } : row);
  const normalized = buildData(uncertain, fixtureFx);
  assert.ok(normalized.rows.filter((row) => row.queryId === 'FL-HK-HKG-SYX').every((row) => row.checkedBagIncluded === null));
  assert.ok(line(calculateBudget(normalized, { route: 'HK', basis: 'official' }), 'baggage').amount > 0);
});

test('a family quote is not manufactured by dividing another party total', () => {
  const noP2 = fixture.filter((row) => !(row.query_id === 'FL-DIRECT-RT' && row.party === 'P2'));
  const budget = calculateBudget(buildData(noP2, fixtureFx));
  assert.equal(budget.complete, false);
  assert.equal(line(budget, 'FL-DIRECT-RT', 'P2').complete, false);
  const perPassenger = noP2.map((row) => row.query_id === 'FL-DIRECT-RT' && row.site === 'trip_com' ? { ...row, per_passenger: { adult: 1000, child: 500 } } : row);
  const derived = line(calculateBudget(buildData(perPassenger, fixtureFx)), 'FL-DIRECT-RT', 'P2');
  assert.equal(derived.amount, 3000);
  assert.equal(derived.missingPrice, true);
  assert.ok(derived.notes.some((note) => note.includes('1인 요금')));
});

test('FX can be replaced without editing totals, and partial/missing FX is disclosed', () => {
  assert.deepEqual(normalizeFx().rates, FALLBACK_FX);
  assert.equal(normalizeFx().fallback, true);
  assert.equal(normalizeFx(fixtureFx).fallback, false);
  assert.equal(normalizeFx({ rates_to_krw: { HKD: { krw_per_unit: 15 }, CNY: 120, USD: 1100 } }).rates.HKD, 15);
  assert.deepEqual(normalizeFx({ rates: { HKD_KRW: 12 } }).fallbackCurrencies, ['CNY', 'USD']);
  const observed = normalizeFx({ ...fixtureFx, source: 'Fixture central bank', rate_date: '2026-12-18', captured_at: '2026-12-19T04:35:00+09:00' });
  assert.equal(observed.sourceName, 'Fixture central bank');
  assert.equal(observed.rateDate, '2026-12-18');
  assert.equal(observed.capturedAt, '2026-12-19T04:35:00+09:00');
  const newer = buildData([...fixture, ...secondPass], { rates: { ...fixtureFx.rates, HKD: 20 } });
  assert.equal(line(calculateBudget(newer, { route: 'HK' }), 'disney-tickets').amount, (80 * 2 + 73) * 20);
});

test('latest repeated row replaces an earlier observation and malformed JSONL fails loudly', () => {
  const replacement = { ...fixture[0], amount_total: 9000, captured_at: '2026-12-19T04:00:00+09:00' };
  const updated = buildData([...fixture, replacement], fixtureFx);
  assert.equal(updated.rows.filter((row) => row.rowId === replacement.row_id).length, 1);
  assert.equal(updated.rows.find((row) => row.rowId === replacement.row_id).amountKRW, 9000);
  assert.throws(() => parseJSONL('{}\nnot json'), /2행/);
});

test('route comparison and hero range come from the same calculator', () => {
  const comparison = compareRoutes(data);
  const range = priceRange(data);
  assert.equal(comparison.HK.lowest.total, calculateBudget(data, { route: 'HK' }).total);
  assert.equal(range.min, Math.min(comparison.DIRECT.lowest.total, comparison.DIRECT.official.total));
  assert.equal(range.max, Math.max(comparison.DIRECT.lowest.total, comparison.DIRECT.official.total));
});

test('real research builds from disk with every required flight, hotel, and budget item', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'sanya-build-'));
  try {
    await mkdir(join(directory, 'research'));
    for (const name of ['prices.jsonl', 'queries.json', 'fx.json']) {
      try { await writeFile(join(directory, 'research', name), await readFile(new URL(`research/${name}`, import.meta.url))); }
      catch (error) { if (error.code !== 'ENOENT' || name !== 'fx.json') throw error; }
    }
    const actual = await buildFromFiles(directory);
    const artifact = JSON.parse(await readFile(join(directory, 'data/prices.json'), 'utf8'));
    assert.equal(actual.rows.length, artifact.rows.length);
    assert.equal(actual.hotels.length, 6);
    assert.ok(actual.rows.length > 0);
    assert.ok(actual.rows.every((row) => typeof row.status === 'string' && Array.isArray(row.conditions)));
    assert.ok(!JSON.stringify(actual).includes('"screenshot"'));
    const priceKeys = actual.rows.filter((row) => row.status === 'ok' && row.amount !== null).map((row) => JSON.stringify([
      row.queryId, row.itemKey, row.stayId, row.party, row.infantParty, row.seller.replace(/\s*\(검색 최저 표시\)$/, '').trim().toLowerCase(), row.currency, row.amount
    ]));
    assert.equal(new Set(priceKeys).size, priceKeys.length);
    assert.ok(actual.rows.filter((row) => row.budgetExclusionReasons.length).every((row) => !row.eligibleForBudget));
    for (const route of ['DIRECT', 'HK']) for (const basis of ['lowest', 'official']) for (const hotel of actual.hotels) {
      const budget = calculateBudget(actual, { route, basis, hotel: hotel.key });
      assert.equal(budget.complete, true, `${route}/${basis}/${hotel.key} has an unpriced item`);
      assert.ok(Number.isFinite(budget.total) && budget.total > 0);
      for (const party of ['P1', 'P2']) {
        for (const id of ['sanya-hotel', 'meals', 'transfers', 'baggage', 'insurance', 'gala', ...(route === 'HK' ? ['disney-hotel', 'disney-tickets'] : [])]) assert.ok(line(budget, id, party), `${party}/${id}`);
        assert.ok(budget.families[party].lines.every((item) => item.sourceLabel && item.notes.length && Number.isFinite(item.amount)));
      }
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('two distinct shortlisted hotels divide the Sanya nights; the Hong Kong night stays separate', () => {
  assert.deepEqual(stayPlan(), [{ key: 'atlantis', nights: 2 }, { key: 'mandarin', nights: 3 }]);
  assert.deepEqual(stayPlan({ ...DEFAULT_TRIP, route: 'HK' }), [{ key: 'atlantis', nights: 2 }, { key: 'mandarin', nights: 2 }]);
  assert.deepEqual(stayPlan({ hotel: 'ritz' }), [{ key: 'ritz', nights: 5 }]);
  const comparison = compareRoutes(data, { ...DEFAULT_TRIP, firstNights: 4 });
  assert.equal(comparison.DIRECT.lowest.options.firstNights, 4);
  assert.equal(comparison.HK.lowest.options.firstNights, 3);
  assert.equal(line(comparison.HK.lowest, 'sanya-hotel-2').nights, 1);
  assert.equal(line(comparison.HK.lowest, 'disney-hotel').amount, line(calculateBudget(data, { route: 'HK' }), 'disney-hotel').amount);
  assert.equal(calculateBudget(data, { ...DEFAULT_TRIP, firstNights: -1 }).options.firstNights, 1);
  assert.throws(() => calculateBudget(data, { ...DEFAULT_TRIP, secondHotel: 'atlantis' }), /다른/);
  for (const key of ['parkhyatt', 'unlisted']) {
    assert.throws(() => calculateBudget(data, { ...DEFAULT_TRIP, secondHotel: key }), /호텔/);
    assert.throws(() => calculateBudget(data, { ...DEFAULT_TRIP, hotel: key }), /호텔/);
  }
  assert.equal(line(calculateBudget(data), 'hotel-transfer'), undefined);
});

test('stay estimates retain the original room, party, quote and source in either position', () => {
  const normalized = buildData([...fixture, ...familyRooms], fixtureFx);
  for (const [hotel, secondHotel] of [['atlantis', 'ritz'], ['ritz', 'atlantis']]) {
    const budget = calculateBudget(normalized, { hotel, secondHotel, firstNights: 2, basis: 'official' });
    const atlantis = line(budget, hotel === 'atlantis' ? 'sanya-hotel' : 'sanya-hotel-2');
    assert.equal(atlantis.fullAmount, 12000);
    assert.equal(atlantis.fullNights, 5);
    assert.equal(atlantis.amount, 12000 * (hotel === 'atlantis' ? 2 : 3) / 5);
    assert.ok(atlantis.estimate && !atlantis.missingPrice);
    assert.ok(atlantis.notes.some((note) => note.includes('4인 기준')));
    assert.match(atlantis.notes[0], /12,000원.*5박.*추정/);
    assert.equal(atlantis.sourceUrl, 'https://example.com/HT-SANYA_atlantis_S5_P2_official');
    const ritz = line(budget, hotel === 'ritz' ? 'sanya-hotel' : 'sanya-hotel-2', 'P2');
    assert.equal(ritz.hotelKey, 'ritz');
    assert.equal(ritz.originalCurrency, 'CNY');
    assert.equal(ritz.originalAmount * fixtureFx.rates.CNY, ritz.fullAmount);
    assert.match(ritz.roomDifferenceNote, /2베드룸/);
  }
});

test('missing second quote preserves estimated fallbacks and partial totals', () => {
  const fallback = line(calculateBudget(data, DEFAULT_TRIP), 'sanya-hotel-2');
  assert.equal(fallback.missingPrice, true);
  assert.equal(fallback.amount, Math.round(fallback.fullAmount * 3 / 5));
  assert.equal(fallback.complete, true);
  const incomplete = calculateBudget(data, { ...DEFAULT_TRIP, secondHotel: 'edition' });
  assert.equal(line(incomplete, 'sanya-hotel-2').complete, false);
  assert.equal(incomplete.complete, false);
  assert.equal(line(incomplete, 'sanya-hotel-2').fullAmount, null);
});

test('breakfast follows each stay and the gala follows the final hotel', () => {
  const extras = fixture.filter(row => row.query_id === 'HT-SANYA' && row.item_key === 'atlantis')
    .map(row => ({ ...row, row_id: row.row_id.replace('atlantis', 'ritz'), item_key: 'ritz', breakfast_coverage: 'adults_child_extra', breakfast_child_price: 75, breakfast_child_currency: 'CNY' }));
  const normalized = buildData([...fixture, ...extras], fixtureFx);
  for (const [hotel, secondHotel, extraDays] of [['atlantis', 'ritz', 3], ['ritz', 'atlantis', 2]]) {
    const budget = calculateBudget(normalized, { hotel, secondHotel, firstNights: 2, breakfast: false, gala: true });
    const included = calculateBudget(normalized, { hotel: 'atlantis', breakfast: false });
    const last = calculateBudget(normalized, { hotel: secondHotel, gala: true });
    assert.equal(line(budget, 'meals').amount - line(included, 'meals').amount, 75 * extraDays * fixtureFx.rates.CNY);
    assert.equal(line(budget, 'gala').amount, line(last, 'gala').amount);
  }
});

test('hotel transfer is one editable allowance shared between families, distinct from airport transfers', () => {
  const defaults = calculateBudget(data, DEFAULT_TRIP);
  const free = calculateBudget(data, { ...DEFAULT_TRIP, transferCNY: 0 });
  for (const party of ['P1', 'P2']) {
    const transfer = line(defaults, 'hotel-transfer', party);
    assert.equal(transfer.amount, 150 * fixtureFx.rates.CNY);
    assert.ok(transfer.estimate);
    assert.equal(line(free, 'hotel-transfer', party).amount, 0);
    assert.equal(line(free, 'transfers', party).amount, line(defaults, 'transfers', party).amount);
  }
  assert.equal(defaults.total - free.total, 300 * fixtureFx.rates.CNY);
  const custom = calculateBudget(data, { ...DEFAULT_TRIP, transferCNY: '72', view: 'P2' });
  assert.equal(line(custom, 'hotel-transfer', 'P2').amount, 36 * fixtureFx.rates.CNY);
  assert.equal(custom.total, free.families.P2.total + 36 * fixtureFx.rates.CNY);
  const odd = calculateBudget(data, { ...DEFAULT_TRIP, transferCNY: 1.01 });
  assert.equal(odd.total - free.total, 101);
  for (const transferCNY of [-1, Infinity, 'invalid']) {
    assert.throws(() => calculateBudget(data, { ...DEFAULT_TRIP, transferCNY }), /예비비/);
  }
});

test('all shortlisted ordered pairs reconcile against real full-stay rows for both routes and bases', async () => {
  const real = JSON.parse(await readFile(new URL('data/prices.json', import.meta.url), 'utf8'));
  assert.equal(TRIP_HOTELS.length, 5);
  for (const hotel of TRIP_HOTELS) for (const secondHotel of TRIP_HOTELS) {
    if (hotel === secondHotel) continue;
    for (const [route, nights] of [['DIRECT', 5], ['HK', 4]]) for (let firstNights = 1; firstNights < nights; firstNights++) {
      const options = { hotel, secondHotel, route, firstNights };
      const range = priceRange(real, options);
      const totals = [];
      for (const basis of ['lowest', 'official']) {
        const budget = calculateBudget(real, { ...options, basis });
        assert.ok(budget.complete);
        assert.equal(budget.total, budget.families.P1.total + budget.families.P2.total);
        totals.push(budget.total);
        for (const party of ['P1', 'P2']) {
          const family = budget.families[party];
          assert.equal(family.total, family.lines.reduce((sum, item) => sum + item.amount, 0));
          for (const [id, key, days] of [['sanya-hotel', hotel, firstNights], ['sanya-hotel-2', secondHotel, nights - firstNights]]) {
            const stay = line(budget, id, party);
            const original = real.rows.find(row => row.rowId === stay.rowId);
            assert.equal(original.itemKey, key);
            assert.equal(original.stayId, 'S' + nights);
            assert.equal(stay.amount, Math.round(original.amountKRW * days / nights));
            assert.equal(stay.sourceUrl, original.url);
            assert.equal(stay.capturedAt, original.capturedAt);
            assert.equal(stay.roomName, original.roomName);
            assert.equal(stay.estimate, true);
            if (key === 'ritz' && party === 'P2' && basis === 'lowest') assert.match(stay.roomDifferenceNote, /최대 3명.*7살.*4살/);
          }
        }
      }
      assert.equal(range.min, Math.min(...totals));
      assert.equal(range.max, Math.max(...totals));
    }
  }
});

test('manual yuan conversions use the original currency amounts and preserve source data and other rates', async () => {
  const real = JSON.parse(await readFile(new URL('data/prices.json', import.meta.url), 'utf8'));
  const original = structuredClone(real);
  const adjusted = withCnyRate(withCnyRate(real, 250), '199.75');
  assert.notEqual(adjusted, real);
  assert.deepEqual(real, original);
  assert.deepEqual(adjusted.fx, {
    ...real.fx, rates: { ...real.fx.rates, CNY: 199.75 }, originalCnyRate: real.fx.rates.CNY, manualCnyRate: true
  });
  for (const [index, row] of adjusted.rows.entries()) {
    const before = real.rows[index];
    const expected = before.currency === 'CNY' && before.status === 'ok' && Number.isFinite(before.amount)
      ? Math.round(before.amount * 199.75) : before.amountKRW;
    assert.deepEqual(row, { ...before, amountKRW: expected, lowestForItem: row.lowestForItem });
  }
  const reset = withCnyRate(adjusted, real.fx.rates.CNY);
  assert.equal(reset.fx.manualCnyRate, false);
  assert.deepEqual(reset.rows, real.rows);
  assert.deepEqual(calculateBudget(reset, DEFAULT_TRIP), calculateBudget(real, DEFAULT_TRIP));
});

test('a changed CNY rate can switch the lowest seller without changing the official offer', async () => {
  const real = JSON.parse(await readFile(new URL('data/prices.json', import.meta.url), 'utf8'));
  const adjusted = withCnyRate(real, 250);
  const query = { queryId: 'HT-SANYA', itemKey: 'atlantis', party: 'P2', stayId: 'S5', basis: 'lowest' };
  assert.equal(selectPrice(real, query).currency, 'CNY');
  const lowest = selectPrice(adjusted, query);
  assert.equal(lowest.currency, 'KRW');
  assert.equal(lowest.lowestForItem, true);
  assert.equal(line(calculateBudget(adjusted, DEFAULT_TRIP), 'sanya-hotel', 'P2').amount, Math.round(lowest.amount * 2 / 5));
  const official = selectPrice(adjusted, { ...query, basis: 'official' });
  assert.equal(official.lowestForItem, false);
  assert.equal(official.amountKRW, official.amount * 250);
  const gap = ritzRoomPriceGap(adjusted);
  assert.equal(gap.gapKRW, (gap.suite.amount - gap.standard.amount) * 250);
});

test('manual CNY rates update both families, meals and ground allowances, leaving non-yuan lines unchanged', async () => {
  const real = JSON.parse(await readFile(new URL('data/prices.json', import.meta.url), 'utf8'));
  const adjusted = withCnyRate(real, 220);
  for (const route of ['DIRECT', 'HK']) {
    const options = { ...DEFAULT_TRIP, route, basis: 'official', gala: true, breakfast: false };
    const before = calculateBudget(real, options);
    const after = calculateBudget(adjusted, options);
    for (const party of ['P1', 'P2']) {
      const family = after.families[party];
      for (const item of family.lines) {
        const old = line(before, item.id, party);
        if (['meals', 'hotel-transfer', 'transfers', 'sanya-hotel'].includes(item.id)) assert.ok(item.amount > old.amount, item.id);
        else assert.equal(item.amount, old.amount, item.id);
      }
      assert.equal(family.total, family.lines.reduce((sum, item) => sum + item.amount, 0));
    }
    assert.equal(line(after, 'hotel-transfer').amount, 150 * 220);
    assert.equal(after.total, after.families.P1.total + after.families.P2.total);
    assert.equal(after.total, compareRoutes(adjusted, options)[route].official.total);
  }
});

test('invalid manual CNY rates fail without overwriting source amounts', () => {
  for (const value of [0, -1, Infinity, NaN, null, false, true, '', ' ', 'bad', '0xFA', [], {}]) {
    assert.throws(() => withCnyRate(data, value), RangeError);
  }
  const failed = { ...data.rows[0], currency: 'CNY', status: 'blocked', amount: 120, amountKRW: null };
  const missing = { ...failed, status: 'ok', amount: null };
  const adjusted = withCnyRate({ ...data, rows: [failed, missing] }, 215);
  assert.ok(adjusted.rows.every(row => row.amountKRW === null && !row.lowestForItem));
});

test('old guest ages stay in survey records, even when the smaller family reuses a room quote', async () => {
  const prices = JSON.parse(await readFile(new URL('./data/prices.json', import.meta.url), 'utf8'));
  assert.deepEqual(prices.parties.P2.children, [7, 4]);
  for (const route of ['DIRECT','HK']) for (const basis of ['lowest','official']) {
    for (const hotel of TRIP_HOTELS) {
      const budget = calculateBudget(prices,{ route, basis, hotel, secondHotel: null });
      for (const line of budget.lines) {
        assert.doesNotMatch(line.notes.join(' '), /(^|[^0-9])2[세살]|6[,/]2(?![0-9])|무릎 탑승/);
      }
    }
  }
});
