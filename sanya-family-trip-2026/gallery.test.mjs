import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { TRIP_HOTELS } from './budget-core.mjs';
import { families } from './families.mjs';
import { makeAlbums } from './gallery.mjs';
import { places } from './places.mjs';

const records = ['hotels','places'].flatMap(name =>
  JSON.parse(readFileSync(new URL(`./photos/${name}.json`, import.meta.url))));
const albums = makeAlbums(records);

test('the cover shows every public photo exactly once, with the island first', () => {
  const cover = albums.get('all');
  assert.equal(cover[0].id, 'wuzhizhou');
  assert.deepEqual(new Set(cover), new Set(records));
  assert.equal(cover.length, records.length);
  assert.equal(new Set(cover.map(p=>p.file)).size, records.length);
  assert.equal(new Set(cover.map(p=>p.original || p.file)).size, records.length);
});

test('public albums contain only attributed photos with local assets', () => {
  for (const p of records) {
    assert.ok(!p.privateOnly && !p.file.startsWith('private-'));
    assert.ok(p.author && p.alt && p.source);
    assert.ok(p.original || new URL(p.source).hostname === 'www.mandarinoriental.com');
    if (p.credit) {
      assert.ok(TRIP_HOTELS.includes(p.id) && !p.license);
      assert.match(p.source, /^https:\/\/www\.(visitsanya|mandarinoriental|ritzcarlton|rosewoodhotels|atlantissanya|gooood)\.c(n|om)\//);
    } else if (p.license === 'Pexels License') {
      assert.equal(p.licenseUrl, 'https://www.pexels.com/license/');
      assert.equal(new URL(p.source).hostname, 'www.pexels.com');
      assert.equal(new URL(p.original).hostname, 'images.pexels.com');
    } else {
      assert.match(p.license, /^CC(?:0| BY)/);
      assert.match(new URL(p.licenseUrl).hostname, /(^|\.)creativecommons\.org$/);
    }
    assert.ok(statSync(new URL('./photos/'+p.file,import.meta.url)).size>0);
  }
});

test('all hotels and attractions have slides, with resort views grouped once', () => {
  for (const id of [...TRIP_HOTELS,...places.map(p=>p.id),'disney']) {
    const photos = albums.get(id);
    assert.ok(photos.length>=3, id);
    assert.equal(photos[0].place || photos[0].id, id);
    assert.equal(photos.length,new Set(photos).size);
  }
  assert.deepEqual(new Set(albums.get('atlantis').map(p=>p.id)), new Set(['atlantis','lost-chambers','aquaventure']));
  for (const key of ['aquaventure', 'lost-chambers']) {
    assert.ok(albums.get(key).every(p=>p.id === key || p.place === key || p.resortView));
  }
  for (const id of TRIP_HOTELS) assert.ok(albums.get(id).every(p=>p.subject?.trim()), id);
  for (const place of places) assert.ok(place.short && place.activity && place.body,place.id);
  assert.ok(albums.get('ritz').filter(p=>p.file.startsWith('ritz-yalong')).every(p=>p.caption.includes('인근')));
});

test('each hotel covers the 6- and 7-year-olds and the 4-year-old, SWOT and source links', () => {
  assert.deepEqual(new Set(Object.keys(families)), new Set(TRIP_HOTELS));
  for (const family of Object.values(families)) {
    for (const field of ['older','four','strength','weakness','opportunity','threat']) {
      assert.ok(family[field]?.trim());
    }
    assert.doesNotMatch(JSON.stringify(family), /(?:^|[^0-9])2살|6살 두|유아용 침대/);
    if (family.breakfast) assert.ok(family.breakfastBasis);
    assert.ok(family.sources.length && family.sources.every(([label,url])=>label && url.startsWith('https://')));
  }
});
