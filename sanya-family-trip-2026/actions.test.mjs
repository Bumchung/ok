import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { travelSteps, rideRequest } from './actions.mjs';
import { DEFAULT_TRIP, TRIP_HOTELS } from './budget-core.mjs';
import { hotels, segments } from './guide.mjs';

const data = JSON.parse(readFileSync(new URL('./data/prices.json', import.meta.url)));
const dates = ['2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01'];
const properties = {
  atlantis:'atlantis-sanya', mandarin:'mandarin-oriental-sanya', ritz:'the-ritz-carlton-sanya',
  rosewood:'san-ya-bao-li-gui-li-jiu-dian', edition:'the-sanya-edition',
};

for (const route of ['DIRECT','HK']) {
  const start = route === 'HK' ? 1 : 0;
  test(`${route} / every two-hotel split uses the actual dates, guests and transfer direction`, () => {
    for (const hotel of TRIP_HOTELS) for (const secondHotel of TRIP_HOTELS) {
      if (hotel === secondHotel) continue;
      for (let split = start + 1; split < dates.length - 1; split++) {
        const options = {...DEFAULT_TRIP, route, hotel, secondHotel, firstNights:split-start};
        const stays = [[hotel,dates[start],dates[split]], [secondHotel,dates[split],dates.at(-1)]];
        assert.deepEqual(segments(options).map(s=>[s.key,s.arrive,s.leave]), stays);
        const message = rideRequest(options,data.parties);
        assert.match(message,/7人（4位成人，3名儿童，分别为7岁、6岁、4岁）/);
        assert.ok(message.includes(dates[split]));
        const from = message.indexOf(hotels[hotel].english);
        assert.ok(from >= 0 && message.indexOf(hotels[secondHotel].english) > from);
        for (const [party, family] of Object.entries(data.parties)) {
          const steps = travelSteps(data,options,party);
          const rooms = steps.filter(s=>s.href?.startsWith('https://www.booking.com/'));
          assert.equal(rooms.length, 2);
          stays.forEach(([id,checkin,checkout],i)=>{
            const url = new URL(rooms[i].href);
            assert.equal(url.pathname, `/hotel/cn/${properties[id]}.html`);
            assert.equal(url.hash, '#availability');
            const params = url.searchParams;
            assert.deepEqual([params.get('checkin'),params.get('checkout')], [checkin,checkout]);
            assert.equal(params.get('lang'), 'ko');
            assert.equal(params.get('no_rooms'), '1');
            assert.equal(params.get('group_adults'), String(family.adults));
            assert.equal(params.get('group_children'), String(family.children.length));
            assert.deepEqual(params.getAll('age').map(Number), party==='P2' ? [7,4] : [6]);
          });
        }
      }
    }
  });

  test(`${route} / the ordered actions use the selected flights, family and Disney hotel`, () => {
    const flights = route === 'HK' ? [['CX417'],['UO250'],['SC8013']] : [['SC8014','SC8013']];
    for (const party of Object.keys(data.parties)) for (const disneyHotel of ['explorers','hollywood']) {
      const steps = travelSteps(data,{...DEFAULT_TRIP, route, disneyHotel},party);
      assert.equal(steps.length, route === 'HK' ? 12 : 8);
      assert.equal(new Set(steps.map(s=>s.key)).size, steps.length);
      assert.equal(steps[0].key, 'documents');
      assert.deepEqual(steps.slice(1,1+flights.length).map(step=>
        data.rows.find(r=>r.party===party && r.url===step.href)?.flight?.numbers), flights);
      const disney = steps.filter(s=>s.href?.startsWith('https://www.hongkongdisneyland.com/'));
      assert.equal(disney.length, route === 'HK' ? 2 : 0);
      if (route === 'HK') {
        assert.ok(data.rows.some(r=>r.itemKey===disneyHotel && r.party===party && r.url===disney[0].href));
        assert.match(disney[1].href, /general-tickets/);
        assert.equal(disney[1].note,party==='P2' ? '12/27 / 성인 2명, 아동 2명' : '12/27 / 성인 2명, 아동 1명');
      }
      assert.match(steps.at(-4).note, route === 'HK' ? /UO250/ : /SC8014/);
      assert.match(steps.at(-3).key, /^move-/);
      assert.equal(steps.at(-3).href, null);
      assert.equal(new URL(steps.at(-2).href).hostname, 's.nia.gov.cn');
      assert.equal(steps.at(-1).href, '#checklist');
      for (const {href} of steps.slice(0,-1)) {
        if (!href) continue;
        assert.match(href, /^https:\/\//);
        assert.doesNotMatch(href, /tempOrderId|orderfill|shoppingid|criteriaToken|sessionid|allianceid|uuid|utm_/i);
      }
    }
  });
}
