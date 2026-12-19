import { travelerNotes } from './reviews.mjs';

// The cover has every photo once. Other views use the selected hotel or attraction.
export function makeAlbums(records) {
  const albums = new Map();
  for (const item of records) {
    if (!albums.has(item.id)) albums.set(item.id, []);
    albums.get(item.id).push(item);
  }
  const resort = albums.get('atlantis');
  if (resort) {
    const related = ['lost-chambers', 'aquaventure'].flatMap(key => albums.get(key) || []);
    resort.push(...related);
    for (const key of ['lost-chambers', 'aquaventure']) {
      if (!albums.has(key)) continue;
      const onsite = resort.filter(p => p.place === key);
      const exterior = resort.filter(p => p.resortView);
      albums.set(key, [...onsite, ...albums.get(key), ...exterior]);
    }
  }
  const first = albums.get('wuzhizhou')?.[0];
  const covers = [...albums.values()].map(group => group[0]);
  albums.set('all', [...new Set([first, ...covers, ...records].filter(Boolean))]);
  return albums;
}

const wrap = (n, length) => (n % length + length) % length;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const chevron = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>';

export function createGallery({ $, escape, hotels, places }) {
  const names = Object.fromEntries(places.map(p => [p.id, p.name]));
  Object.entries(hotels).forEach(([id, h]) => names[id] = h.short);
  names.disney = '홍콩 디즈니랜드';
  names.all = '전체 사진';
  let albums, viewer, link;
  const positions = new Map();
  const album = node => albums.get(node.dataset.gallery);
  const indexOf = node => Number(node.dataset.index);
  const caption = p => p.caption || '';
  const rights = p => p.credit ? escape(p.credit) : link(p.licenseUrl,p.license);

  function facilities(id) {
    return albums.get(id).map((p,i) => p.facility
      ? `<button type="button" data-facility="${i}" aria-haspopup="dialog">${escape(p.subject)}</button>` : ''
    ).join('');
  }

  function image(p, side, eager) {
    const attrs = side ? 'alt="" aria-hidden="true" fetchpriority="low"' : `alt="${escape(p.alt)}"${eager?' fetchpriority="high"':''}`;
    return `<img data-side="${side}" data-file="${escape(p.file)}" src="${escape(p.src)}" ${attrs} ${eager?'':'loading="lazy"'} draggable="false">`;
  }

  function track(list, n, eager) {
    return image(list[n], 0, eager) + (list.length > 1
      ? image(list[wrap(n-1, list.length)], -1, false) + image(list[wrap(n+1, list.length)], 1, false) : '');
  }

  function thumbnails(list, n, labels) {
    return `<div class="thumbs" aria-label="사진 미리보기">${list.map((p,i) =>
      `<button type="button" data-thumb="${i}" aria-label="${i+1}번째 사진, ${escape(p.alt)}" aria-pressed="${i===n}"><img loading="lazy" fetchpriority="low" draggable="false" src="${escape(p.src)}" alt="">${labels ? `<span>${escape(p.subject)}</span>` : ''}</button>`
    ).join('')}</div>`;
  }

  function photo(id, { eager=false, thumbs=false, large=false } = {}) {
    const list = albums.get(id);
    if (!list?.length) return '';
    const n = positions.get(id) || 0;
    const p = list[n], multi = list.length > 1;
    const label = id==='all' ? caption(p) || names[p.id] : caption(p);
    const contents = `<span class="photo-track">${track(list,n,eager)}</span>`;
    return `<div class="gallery" data-gallery="${id}" data-index="${n}" data-count="${list.length}" role="group" aria-label="${escape(names[id])}">
      <div class="photo-frame">
        ${large ? `<div class="photo" id="picture">${contents}</div>` :
          `<button type="button" class="photo" aria-haspopup="dialog" aria-label="${escape(p.alt)} 크게 보기">${contents}</button>
          <span class="photo-caption" ${label?'':'hidden'}>${escape(label)}</span>`}
        ${multi ? `<button type="button" class="slide-arrow back" ${large?'id="prev"':''} data-step="-1" aria-label="이전 사진">${chevron}</button>
          <button type="button" class="slide-arrow forward" ${large?'id="next"':''} data-step="1" aria-label="다음 사진">${chevron}</button>
          <span class="image-count" ${large?'id="page-number"':''} aria-live="polite">${n+1} / ${list.length}</span>` : ''}
      </div>
      ${large ? '<div class="photo-description"><strong id="picture-title" aria-live="polite"></strong><div id="picture-source"></div></div>' : ''}
      ${multi && (thumbs || large) ? thumbnails(list,n,thumbs) : ''}
    </div>`;
  }

  function highlight(node) {
    const row = node.querySelector('.thumbs');
    if (!row) return;
    const n = indexOf(node);
    const active = row.children[n];
    row.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    active.setAttribute('aria-pressed', 'true');
    if (row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft = active.offsetLeft - (row.clientWidth-active.clientWidth)/2;
  }

  function describe(p) {
    $('#picture-title').textContent = [caption(p), p.alt].filter(Boolean).join(' / ');
    $('#picture-source').innerHTML = [
      link(p.source,p.author || '사진 출처'), rights(p), p.original ? link(p.original,'원본 ↗') : '',
    ].join(' ');
  }

  function preview(id) {
    const p = albums.get(id)?.[0];
    return p ? `<img class="map-thumb" src="${escape(p.src)}" alt="${escape(p.alt)}" loading="lazy">` : '';
  }

  function openAlbum(id, selected) {
    if (selected) {
      const cover = $('#cover-photo .gallery');
      move(cover, albums.get(id).indexOf(selected)-indexOf(cover));
    }
    const place = places.find(p => p.id === id);
    const info = $('#place-info');
    info.hidden = !place;
    info.innerHTML = place ? `<p class="place-conclusion"><strong>${place.conclusion}</strong></p><p>${place.body}</p>
      <div class="inline-sources"><button data-pin="${id}">지도에서 보기</button>${link(place.mapUrl,'Google Maps ↗')}${link(place.sourceUrl,place.sourceLabel+' ↗')}</div>
      ${travelerNotes(place.id, link)}` : '';
    $('#album-name').textContent = names[id];
    $('#view-all').hidden = id==='all';
    $('#large-gallery').innerHTML = photo(id,{large:true, eager:true});
    const node = $('#large-gallery .gallery');
    describe(album(node)[indexOf(node)]);
    if (!viewer.open) {
      viewer.showModal();
      viewer.querySelector('.dismiss').focus({preventScroll:true});
    }
    viewer.scrollTop = 0;
    highlight(node);
  }

  // Update the logical position immediately, even for rapid taps during a transition.
  function move(node, delta, drag=0) {
    const id = node.dataset.gallery, list = album(node);
    const n = wrap(indexOf(node)+delta, list.length);
    const p = list[n];
    positions.set(id,n);
    for (const item of document.querySelectorAll(`[data-gallery="${id}"]`)) {
      const rail = item.querySelector('.photo-track');
      if (indexOf(item) !== n) {
        item.dataset.index = n;
        rail.innerHTML = track(list,n,true);
        item.querySelector('.image-count').textContent = `${n+1} / ${list.length}`;
        if (viewer.contains(item)) describe(p);
        else {
          item.querySelector('.photo').setAttribute('aria-label',p.alt+' 크게 보기');
          const label = item.querySelector('.photo-caption');
          label.textContent = id==='all' ? caption(p) || names[p.id] : caption(p);
          label.hidden = !label.textContent;
        }
        highlight(item);
      }
      if (node!==item || !item.getClientRects().length) continue;
      rail.getAnimations().forEach(a=>a.cancel());
      rail.style.transform='';
      if (reduced() || Math.abs(delta)>1) continue;
      const x = Math.sign(delta)*rail.clientWidth + drag;
      if (x) rail.animate([{transform:`translateX(${x}px)`},{transform:'translateX(0)'}],
        {duration:190, easing:'cubic-bezier(.2,.7,.25,1)'});
    }
  }

  function mount(records, makeLink) {
    link = makeLink;
    albums = makeAlbums(records.map(p => ({...p,src:'photos/'+p.file})));
    viewer = $('#viewer');
    $('#view-all').onclick=()=>{
      const current = $('#large-gallery .gallery');
      openAlbum('all',album(current)[indexOf(current)]);
      $('#viewer .dismiss').focus({preventScroll:true});
    };
    document.addEventListener('click', e=>{
      if (e.target.matches('.dismiss,dialog')) {
        e.target.closest('dialog').close();
        return;
      }
      const facility = e.target.closest('[data-facility]');
      if (facility) {
        const card = facility.closest('.hotel-images').querySelector('.gallery');
        move(card, Number(facility.dataset.facility)-indexOf(card));
        openAlbum(card.dataset.gallery);
        return;
      }
      const open = e.target.closest('[data-album]');
      if (open) return openAlbum(open.dataset.album);
      const node = e.target.closest('.gallery');
      if (!node) return;
      const btn = e.target.closest('button');
      if (btn?.matches('[data-step]')) move(node,Number(btn.dataset.step));
      if (btn?.matches('[data-thumb]')) move(node,Number(btn.dataset.thumb)-indexOf(node));
      if (btn?.matches('.photo')) openAlbum(node.dataset.gallery);
    });
    document.addEventListener('keydown',e=>{
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const node = viewer.open ? $('#large-gallery .gallery') : e.target.closest('.gallery');
      if (!node || album(node).length<2) return;
      const n = indexOf(node);
      const delta = {ArrowLeft:-1,ArrowRight:1,Home:-n,End:album(node).length-1-n}[e.key];
      if (typeof delta!=='number') return;
      e.preventDefault();
      move(node, delta);
      if (e.target.matches('[data-thumb]')) node.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    });
    viewer.onclose = () => { if (!viewer.open) $('#large-gallery').replaceChildren(); };
    bindSwipe(move);
    $('#photo-credits').innerHTML = `<details><summary>사진 출처와 이용 조건 (${records.length}장)</summary><p>일부 사진은 웹에 맞춰 크기와 파일 형식을 바꿨습니다. 촬영 시기와 객실 유형에 따라 실제 모습과 다를 수 있습니다. 호텔과 관광청 사진의 이용 조건은 각 출처에서 확인하세요.</p><ol>${records.map(p =>
      `<li>${link(p.source,p.alt)} / ${escape(p.author)} ${p.original ? link(p.original,'원본') : ''} ${rights(p)}</li>`).join('')}</ol></details>`;
  }

  function restoreThumbnails() {
    for (const node of document.querySelectorAll('.hotel-images .gallery')) {
      if (indexOf(node)) highlight(node);
    }
  }

  return {photo, preview, facilities, mount, restoreThumbnails};
}

function bindSwipe(move) {
  let gesture, suppress;
  document.addEventListener('pointerdown',e=>{
    suppress=null;
    const frame=e.target.closest('.photo-frame');
    if (!frame || e.button!==0 || !e.isPrimary || frame.closest('.gallery').dataset.count==='1') return;
    const rail=frame.querySelector('.photo-track');
    gesture={frame,rail, pointer:e.pointerId, x:e.clientX, y:e.clientY, start:e.timeStamp, dx:0};
  });
  document.addEventListener('pointermove',e=>{
    const g=gesture;
    if (!g || e.pointerId!==g.pointer) return;
    const dx=e.clientX-g.x, dy=e.clientY-g.y;
    if (!g.moving) {
      if (Math.max(Math.abs(dx),Math.abs(dy))<7) return;
      if (Math.abs(dx)<=Math.abs(dy)) { gesture=null; return; }
      g.moving=true;
      g.frame.setPointerCapture(e.pointerId);
      g.rail.getAnimations().forEach(a=>a.cancel());
    }
    const width=g.frame.clientWidth;
    g.dx=Math.max(-width,Math.min(width,dx));
    g.rail.style.transform=`translateX(${g.dx}px)`;
  });
  function finish(e) {
    const g=gesture;
    if (!g || e.pointerId!==g.pointer) return;
    // Touch initially captures the inner button. Its loss is part of the transfer to the frame.
    if (e.type==='lostpointercapture' && e.target!==g.frame) return;
    gesture=null;
    if (!g.moving) return;
    suppress=g.frame;
    const quick=e.timeStamp-g.start<250;
    const threshold=quick?20:Math.min(g.frame.clientWidth*.19,64);
    const step=e.type==='pointerup' && Math.abs(g.dx)>=threshold ? -Math.sign(g.dx) : 0;
    move(g.frame.closest('.gallery'),step,g.dx);
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) document.addEventListener(type,finish);
  document.addEventListener('click',e=>{
    if (suppress?.contains(e.target) && e.detail>0) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    suppress=null;
  },true);
}
