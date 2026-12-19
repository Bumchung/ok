import test from 'node:test';
import assert from 'node:assert/strict';
import { TRIP_HOTELS } from './budget-core.mjs';
import { places } from './places.mjs';
import { rating, reviews, travelerNotes } from './reviews.mjs';

test('모든 숙소와 명소에 후기 두 항목과 고유한 원문이 있다', () => {
  const ids = [...TRIP_HOTELS, ...places.map(p=>p.id)];
  assert.deepEqual(Object.keys(reviews).sort(), ids.sort());
  assert.equal(new Set(ids.map(id=>reviews[id].url)).size, ids.length);
  for (const id of ids) {
    const r = reviews[id];
    assert.equal(new URL(r.url).protocol, 'https:');
    assert.ok(r.liked && r.note && r.liked !== r.note, id);
    assert.ok(r.score > 0 && r.score <= 5, id);
    if (r.count !== undefined) {
      assert.ok(Number.isInteger(r.count) && r.count > 0, id);
      assert.ok(rating(id).includes(r.count.toLocaleString('ko-KR')+'건'), id);
    }
  }
});

test('숙소는 씨트립의 종합 점수와 별개로 네 가지 항목을 표시한다', () => {
  for (const id of TRIP_HOTELS) {
    const r = reviews[id];
    assert.equal(new URL(r.url).hostname, 'hotels.ctrip.com');
    assert.equal(r.scores.length, 4);
    assert.ok(r.scores.every(n=>n > 0 && n <= 5), id);
  }
});

test('범위가 다른 명소와 오래된 후기는 구분해서 표시한다', () => {
  const link = (url, label) => `<a href="${url}">${label}</a>`;
  const beach = travelerNotes('yalong-beach', link);
  assert.match(beach, /가오더지도/);
  assert.match(beach, /천하제일만/);
  assert.doesNotMatch(beach, /건|undefined/);
  assert.match(travelerNotes('cdf', link), /2018년/);
  assert.ok(travelerNotes('lost-chambers', link).includes(reviews.aquaventure.url));
});
