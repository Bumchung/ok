import { segments, hotels, $, escape } from './guide.mjs';
import { routes, sources } from './travel-content.mjs';

const roomPaths = {
  atlantis:'atlantis-sanya', mandarin:'mandarin-oriental-sanya',
  rosewood:'san-ya-bao-li-gui-li-jiu-dian', ritz:'the-ritz-carlton-sanya', edition:'the-sanya-edition',
};
const cardUrl = 'https://s.nia.gov.cn/ArrivalCardFillingPC/';
const pickupUrl = 'https://www.kkday.com/ko/trans/airport_transfer/airport/syx-sanya-phoenix-international-airport';
const source = id => sources.find(s=>s.id===id).url;

function roomSearch(stay, family) {
  const url = new URL(`https://www.booking.com/hotel/cn/${roomPaths[stay.key]}.html`);
  url.search = new URLSearchParams({
    lang:'ko', checkin:stay.arrive, checkout:stay.leave, no_rooms:1,
    group_adults:family.adults, group_children:family.children.length, selected_currency:'KRW',
  });
  family.children.forEach(age=>url.searchParams.append('age',age));
  url.hash='availability';
  return url.href;
}

// Link to each party's actual flight selection. An alternative flight can share the same query ID.
export function travelSteps(data, options, party) {
  const hk = options.route==='HK', family = data.parties[party];
  const [first, second] = segments(options);
  const lookup = (queryId,site,itemKey=queryId) => data.rows.find(r=>
    r.queryId===queryId && r.site===site && r.itemKey===itemKey && r.party===party && r.status==='ok' && r.official
  );
  const steps = [];
  function add(key,title,note,action,href) {
    steps.push({key, title, note, action, href});
  }
  add('documents','여권과 영문 이름','만료일 확인, 탑승자 영문명 대조','중국 무비자',source('china-visa'));

  const flight = (id, title, date) => {
    const row = lookup(id,'google_flights');
    add(id,title, date+' / '+row.flight.numbers.join(' ↔ '),'항공권 찾기',row.url);
  };
  if (hk) {
    flight('FL-HK-ICN-HKG','인천 → 홍콩','12/27');
    flight('FL-HK-HKG-SYX','홍콩 → 싼야','12/28');
    flight('FL-HK-SYX-ICN','싼야 → 인천','1/1');
    const lodge = options.disneyHotel;
    add(lodge, lodge==='explorers'?'디즈니 익스플로러스 로지':'디즈니 할리우드 호텔',
      '12/27 – 12/28 / 1박','객실 찾기',lookup('HT-HKDL','official',lodge).url);
    const tickets = `12/27 / 성인 ${family.adults}명, 아동 ${family.children.length}명`;
    add('disney','홍콩 디즈니랜드',tickets,'입장권 찾기','https://www.hongkongdisneyland.com/ko/book/general-tickets');
  } else flight('FL-DIRECT-RT','인천 ↔ 싼야','12/27 – 1/1');

  for (const stay of [first,second]) {
    add(`${stay.key}-${stay.arrive}-${stay.leave}`, stay.name, `${stay.date} / ${stay.nights}박`,
      '객실 찾기',roomSearch(stay,family));
  }
  const arrival = routes[options.route].legs[1];
  const routeKey = [options.route,first.key,second.key,second.arrive].join('-');
  add('pickup-'+routeKey,'싼야 공항 픽업',`${hk?'12/28':'12/27'} ${arrival.arrive} 도착 / ${arrival.flight}`,'차량 찾기',pickupUrl);
  add('move-'+routeKey,'호텔 간 차량 문의',`${second.date.split(' ')[0]} / 두 가족 7명과 유모차`,'중국어 복사',null);
  add('entry-'+options.route+'-'+first.key,'중국 입국카드','국가이민관리국 공식 사이트','작성하기',cardUrl);
  add('packing-'+routeKey,'출발 전 최종 확인','수하물, 통신, 아이 여권','목록 보기','#checklist');
  return steps;
}

export function rideRequest(options, parties) {
  const families = Object.values(parties);
  const adults = families.reduce((n,f) => n + f.adults, 0);
  const children = families.flatMap(f => f.children).sort((a,b) => b-a);
  const [first,second]=segments(options);
  return `您好！我们想预约 ${second.arrive} 从 ${hotels[first.key].english} 到 ${hotels[second.key].english} 的接送服务。我们一共${adults + children.length}人（${adults}位成人，${children.length}名儿童，分别为${children.join("岁、")}岁），还有行李和婴儿车。请问需要安排几辆车？能否提供适合孩子的安全座椅？请告知可接送的时间、上车地点和总费用，谢谢！`;
}

export function setupActions(data, toast) {
  const panel=$('#travel-actions'), list=$('#action-list');
  const prefix='sanya-2026-action-';
  let party=new URLSearchParams(location.search).get('party')==='P2' ? 'P2' : 'P1';
  let options;
  const saved=new Map();
  function read(key) {
    if (!saved.has(key)) {
      try { saved.set(key,localStorage.getItem(prefix+key)==='1'); }
      catch { saved.set(key,false); }
    }
    return saved.get(key);
  }

  function progress() {
    const boxes=[...list.querySelectorAll('input')];
    const next=boxes.find(b=>!b.checked);
    const done=boxes.filter(b=>b.checked).length;
    boxes.forEach(b=>{
      if (b===next) b.closest('li').setAttribute('aria-current','step');
      else b.closest('li').removeAttribute('aria-current');
    });
    $('#action-count').textContent=next?`${done} / ${boxes.length} 완료`:'모두 완료';
    $('#action-progress').max=boxes.length;
    $('#action-progress').value=done;
  }

  const planKeys=['route','hotel','secondHotel','firstNights','disneyHotel'];
  // Keep the chosen itinerary on reload or return from a booking site. Never share completion flags.
  function remember() {
    const url=new URL(location.href);
    for (const key of planKeys) {
      url.searchParams.set(key,options[key]);
    }
    url.searchParams.delete('infant');
    url.searchParams.set('party',party);
    try { history.replaceState(history.state,'',url); } catch { /* Some file viewers restrict URL changes. */ }
  }
  function render(nextOptions) {
    const changed=options && planKeys.some(key=>nextOptions[key]!==options[key]);
    options=nextOptions;
    if (changed) remember();
    const group=data.parties[party];
    $('#action-route').textContent=routes[options.route].label;
    $('#action-people').textContent=`성인 ${group.adults}명, 아이 ${group.children.map(age=>age+'살').join('과 ')} / 객실 1개`;
    panel.querySelectorAll('[data-party]').forEach(button=>button.setAttribute('aria-pressed',button.dataset.party===party));
    list.innerHTML=travelSteps(data,options,party).map(({key,title,note,action,href},i)=>{
      // Keep unrelated checkmarks when a family corrects the ages for rooms and tickets.
      const roomOrTicket = key==='disney' || href?.includes('booking.com/hotel/');
      const ages = key.startsWith('move-') ? Object.values(data.parties).flatMap(f=>f.children)
        : roomOrTicket && party==='P2' ? group.children : [];
      const id=[party,key,...ages].join('-');
      const external=href && !href.startsWith('#');
      const label=escape(title+' '+action);
      const icon=external ? '↗' : '→';
      const control=href ? `<a class="step-link" href="${escape(href)}" aria-label="${label}" ${external?'target="_blank" rel="noopener noreferrer"':''}>${action}<span aria-hidden="true">${icon}</span></a>`
        : `<button type="button" class="step-link" id="copy-ride" aria-label="${label}">${action}<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/></svg></button>`;
      return `<li data-task="${key}">
        <label><input type="checkbox" aria-label="${escape(title)} 완료" value="${id}" ${read(id)?'checked':''}>
          <span class="step-number" aria-hidden="true">${i+1}</span>
        </label>
        <span class="step-info"><strong>${escape(title)}</strong><small>${escape(note)}</small></span>
        ${control}</li>`;
    }).join('');
    progress();
  }

  list.onchange=e=>{
    const {value,checked}=e.target;
    saved.set(value,checked);
    try { localStorage.setItem(prefix+value,checked?'1':'0'); }
    catch { toast('이 브라우저에서는 완료 표시가 새로고침 후 사라집니다.'); }
    progress();
  };
  panel.querySelectorAll('[data-party]').forEach(button=>button.onclick=()=>{
    party=button.dataset.party;
    remember();
    render(options);
  });
  list.onclick=async e=>{
    if (!e.target.closest('#copy-ride')) return;
    const request=rideRequest(options,data.parties);
    try {
      await navigator.clipboard.writeText(request);
      toast('차량 대수, 카시트, 시간과 총요금을 묻는 중국어 문장을 복사했습니다. 호텔 채팅에 붙여 넣으세요.');
    } catch { window.prompt('아래 중국어 문의문을 복사해 호텔에 보내세요.',request); }
  };
  $('#toggle-actions').onclick=()=>{
    const content=$('#action-body');
    content.hidden=!content.hidden;
    $('#toggle-actions').setAttribute('aria-expanded',String(!content.hidden));
    $('#toggle-actions').textContent=content.hidden?'펼치기':'접기';
  };
  $('#back-to-actions').onclick=()=>{
    if ($('#action-body').hidden) $('#toggle-actions').click();
  };
  return render;
}
