import { $, escape, hotels, maps, distance, km, photo, preview } from './guide.mjs';
import { coordinates, venues } from './venues.mjs';
import { places } from './places.mjs';

const airport = { id:'airport', name:'싼야 펑황공항', short:'싼야 공항', english:'Sanya Phoenix International Airport', category:'공항', area:'싼야베이' };
const areas = ['하이탕베이','하이탕베이','야룽베이','싼야 서부','싼야 서부','하이탕베이','다둥하이','싼야베이','하이탕베이','바오팅'];
const point = v => coordinates[v.id] || [v.lat,v.lng];
const mapUrl = v => v.mapUrl || maps([v.english || v.name, v.hotel ? hotels[v.hotel].english : 'Sanya'].join(' '));
const byCategory = {'식당':'#ec7740','카페':'#916243','명소':'#029781','호텔':'#714ad8','공항':'#313236'};
const clamp = (n,lo,hi) => Math.min(hi,Math.max(n,lo));
const selectOptions = list => list.map(([key,label])=>`<option value="${escape(key)}">${escape(label)}</option>`).join('');

// Local OSM vectors, equirectangular projection at 18.3° N. The dotted line represents order only.
function createMap(geo,onSelect) {
  const view = $('#map-view'), canvas = $('#base-map'), ctx = canvas.getContext('2d');
  const ratio = Math.cos(18.3*Math.PI/180);
  let width,height,zoom=1,scale,center,route,filtered=[],selected,drag,user;
  const xy = ([lat,lng]) => [width/2+(lng-center[1])*scale*ratio,height/2-(lat-center[0])*scale];
  function draw() {
    width=view.clientWidth; height=view.clientHeight;
    const dpr=Math.min(window.devicePixelRatio || 1,2);
    canvas.width=width*dpr; canvas.height=height*dpr;
    ctx.scale(dpr,dpr);
    scale=Math.min((width-72)/.54,(height-76)/.30)*zoom;
    ctx.lineCap='round'; ctx.lineJoin='round';
    function layer(name,fill,stroke,weight) {
      ctx.beginPath();
      for(const ring of geo[name]) {
        ring.forEach(([x,y],i)=>{ const [px,py]=xy([y,x]); if(i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py); });
      }
      if(fill){ ctx.fillStyle=fill; ctx.fill(); }
      if(stroke){ ctx.strokeStyle=stroke; ctx.lineWidth=weight; ctx.stroke(); }
    }
    ctx.fillStyle='#c7e8ff';ctx.fillRect(0,0,width,height);
    layer('coastline','#f3f4ef','#afd2d7',1);
    layer('green','#d5ebd8');
    layer('water','#b9e0f7');
    layer('minor',null,'#dde1df',Math.min(4,1.6*zoom));
    layer('minor',null,'#fff',Math.min(3,zoom));
    layer('roads',null,'#fff',Math.min(7,3*zoom));
    layer('roads',null,'#f2cb8b',Math.min(4,1.6*zoom));
    ctx.font='600 12px Pretendard, sans-serif';ctx.textAlign='center';
    for (const [label,lat,lng] of [['싼야베이',18.258,109.419],['야룽베이',18.201,109.642],['하이탕베이',18.312,109.782],['다둥하이',18.178,109.521],['싼야',18.275,109.516]]) {
      const [x,y]=xy([lat,lng]);ctx.fillStyle='#547e95';ctx.fillText(label,x,y);
    }
    const stops = route.map(v=>xy(point(v)));
    ctx.beginPath();
    stops.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));ctx.closePath();
    ctx.strokeStyle='white';ctx.lineWidth=4;ctx.stroke();
    ctx.setLineDash([5,5]);ctx.lineWidth=2.5;ctx.strokeStyle='#2671eb';ctx.stroke();ctx.setLineDash([]);
    const units = [0.2,0.5,1,2,5,10].filter(k=>k*scale/111<74).pop() || .1;
    ctx.fillStyle='#273844';ctx.fillText(units+' km',46,height-19);
    ctx.fillRect(46-units*scale/222,height-13,units*scale/111,2);
    // Keep close resort markers separate. The line ends at each true position.
    const [,a,b]=stops;
    const offset = Math.abs(a[0]-b[0])<88 && Math.abs(a[1]-b[1])<34 ? (36-Math.abs(a[1]-b[1]))/2 : 0;
    const seen = [], labels=[];
    const candidates = [selected,...route,...filtered].filter(Boolean);
    for(const v of candidates) {
      const [x,actualY]=xy(point(v)),i=route.indexOf(v),active=selected===v;
      const lower = i===1 ? a[1]>=b[1] : i===2 && a[1]<b[1];
      const y=actualY+(i>0 && offset ? (lower?offset:-offset) : 0);
      if(y!==actualY){
        ctx.beginPath();ctx.moveTo(x,actualY);ctx.lineTo(x,y);
        ctx.lineWidth=2;ctx.strokeStyle='#1d77ff';ctx.stroke();
      }
      if(x<3||x>width-3||y<3||y>height-3) continue;
      const large=i>=0||active;
      if(seen.some(([px,py,id])=>v.id===id || (!large && Math.hypot(px-x,py-y)<(zoom>2?21:26)))) continue;
      seen.push([x,y,v.id]);
      const name=v.short||v.name;
      const caption=large?`<span class="pin-label ${(lower && offset) || y<38?'below':''} ${x>width-85?'align-end':x<85?'align-start':''}">${escape(name)}</span>`:'';
      labels.push(`<button class="pin ${large?'big':''} ${active?'focus-pin':''}" aria-label="${escape(v.name)}" title="${escape(v.name)}" data-marker="${v.id}" style="left:${x}px;top:${y}px;--color:${i>0?'#1d77ff':byCategory[v.category]}"><b>${i===0?'✈':i>0?i:''}</b>${caption}</button>`);
    }
    if(user) { const [x,y]=xy(user); labels.push(`<span class="user-pin" style="left:${x}px;top:${y}px"></span>`); }
    $('#pins').innerHTML=labels.reverse().join('');
    $('#plus').disabled=zoom>=42;$('#minus').disabled=zoom<=1;
  }
  function fit() {center=[18.321,109.484]; zoom=1; draw();}
  function scaleBy(k){ zoom=clamp(zoom*k,1,42);if(zoom===1) fit(); else draw(); }
  $('#fit').onclick=fit;$('#plus').onclick=()=>scaleBy(1.75);$('#minus').onclick=()=>scaleBy(1/1.75);
  $('#pins').onclick=e=>{const pin=e.target.closest('[data-marker]'); if(pin)onSelect(pin.dataset.marker);};
  view.onpointerdown=e=>{
    if(e.target.closest('button,a'))return;
    view.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY};
  };
  view.onpointermove=e=>{
    if(!drag)return;
    center=[clamp(center[0]+(e.clientY-drag.y)/scale,18.15,18.52),clamp(center[1]-(e.clientX-drag.x)/scale/ratio,109.14,109.85)];
    drag={x:e.clientX,y:e.clientY};draw();
  };
  view.onpointerup=view.onpointercancel=view.onlostpointercapture=()=>{drag=null;};
  new ResizeObserver(()=>{if(route)draw();}).observe(view);
  return (stops,results,focus,move,pos)=>{
    route=stops;filtered=results;selected=focus;user=pos;
    if(move==='all'||!center)fit();
    else{ if(move && focus){center=point(focus);zoom=move==='spot'?8:3;}draw(); }
  };
}
function download(rows,format) {
  const csv = value => '"'+String(value).replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"';
  const text = format==='csv' ? '\uFEFF'+[['이름','지역','분류','위도','경도','출처','지도'],...rows.map(v=>[v.name,v.area,v.category,...point(v),v.url,mapUrl(v)])].map(line=>line.map(csv).join(',')).join('\r\n')
    : `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>싼야 여행</name>${rows.map(v=>`<Placemark><name>${escape(v.name)}</name><description>${escape(v.url)}</description><Point><coordinates>${point(v)[1]},${point(v)[0]},0</coordinates></Point></Placemark>`).join('')}</Document></kml>`;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:format==='csv'?'text/csv;charset=utf-8':'application/vnd.google-earth.kml+xml'}));
  a.download='sanya.'+format; a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

export function setupMap(geo,extras,link,toast) {
  const list = [
    ...Object.entries(hotels).map(([id,h])=>({...h,id,category:'호텔',summary:h.reason})),
    ...places.map((p,i)=>({...p,area:areas[i],category:'명소',url:p.sourceUrl,summary:p.conclusion})),
    ...venues,...extras,
  ];
  const get = id => id==='airport'?airport:list.find(v=>v.id===id);
  const map = createMap(geo,id=>focus(id,false));
  let stops,filter='',base,shown,selected,limit=5,user;
  const search = $('#search'), area=$('#area'), origin=$('#origin');
  area.innerHTML=selectOptions([['','전체 지역'],...[...new Set(list.map(v=>v.area))].sort().map(v=>[v,v])]);
  $('#kinds').innerHTML=['','호텔','명소','식당','카페'].map(key=>`<button data-kind="${key}">${key||'전체'}</button>`).join('');
  $('#map-title').textContent=`싼야 여행 지도`;
  $('#map').insertAdjacentHTML('beforeend',`<p class="hint">직선거리 기준입니다. 지도에 등록된 가게는 방문 전 영업 여부를 확인하세요. <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> / <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a> / <a href="./data/geography.json">지도 데이터</a> / <a href="./data/nearby.json">장소 데이터</a></p>`);
  function detail(v) {
    const target = v.hotel||v.id;
    return `<div class="poi">${coordinates[target] && target!=='airport'?photo(target):''}<div>
      <span class="small">${escape(v.area)} / ${v.category} ${v.hotel?'/ '+hotels[v.hotel].short:''}</span>
      <h3>${escape(v.name)}${v.id==='wuzhizhou'?' 선착장':''}</h3><p>${escape(v.summary)}</p>
      <div class="inline-sources">${v.url?link(v.url,'상세 정보 ↗'):''}${link(mapUrl(v),'외부 지도 ↗')}</div>
    </div></div>`;
  }
  function focus(id,move) {
    selected=get(id); if(!selected)return;
    $('#pin-info').innerHTML=detail(selected);
    map(stops,shown,selected,move?'spot':null,user);
    if(move) $('#map').scrollIntoView();
  }
  function results() {
    $('#results').innerHTML = shown.slice(0,limit).map(v=>`<button data-pin="${v.id}" class="place-result">
      ${preview(v.id) || `<span class="dot" style="background:${byCategory[v.category]}"></span>`}<span><strong>${escape(v.name)}</strong>
      <small>${v.category} / ${escape(v.hotel?hotels[v.hotel].short:v.area)} ${v.english?' / '+escape(v.english):''}</small></span>
      <b>${km(distance(base,point(v)))} ›</b></button>`).join('')||'<p class="notice">검색 결과가 없습니다. 지역이나 검색어를 바꿔 보세요.</p>';
    $('#more').hidden=limit>=shown.length;
    $('#more').textContent=`${Math.min(10,shown.length-limit)}곳 더 보기`;
  }
  function refresh() {
    base=origin.value==='me'?user:coordinates[origin.value];
    const term=search.value.trim().toLowerCase();
    shown=list.filter(v=>(!filter||v.category===filter) && (!area.value||v.area===area.value) && [v.name,v.english,v.area,v.summary,hotels[v.hotel]?.name].join(' ').toLowerCase().includes(term))
      .sort((a,b)=>distance(base,point(a))-distance(base,point(b)));
    document.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(filter===b.dataset.kind)));
    $('#found').textContent=`${shown.length} / ${list.length}곳`;
    $('#csv').disabled=$('#kml').disabled=!shown.length;
    limit=5;results();
    selected=shown[0];
    $('#pin-info').innerHTML=selected?detail(selected):'';
    map(stops,shown,selected,selected&&(term||area.value)?'region':'all',user);
  }
  search.oninput=area.onchange=origin.onchange=refresh;
  $('#kinds').onclick=e=>{ const b=e.target.closest('[data-kind]'); if(b){ filter=b.dataset.kind; refresh(); } };
  $('#more').onclick=()=>{limit+=10;results();};
  $('#csv').onclick=()=>download(shown,'csv');
  $('#kml').onclick=()=>download(shown,'kml');
  document.addEventListener('click',e=>{
    const button = e.target.closest('[data-pin]');
    if (!button) return;
    button.closest('dialog')?.close();
    focus(button.dataset.pin,true);
  });
  $('#locate').onclick=()=>{
    if(!navigator.geolocation) return toast('위치를 사용할 수 없습니다. 호텔을 기준으로 선택해 주세요.');
    navigator.geolocation.getCurrentPosition(({coords})=>{
      user=[coords.latitude,coords.longitude];
      if(!origin.querySelector('[value="me"]'))origin.add(new Option('내 위치','me'));
      origin.value='me';refresh();
    },()=>toast('위치를 가져오지 못했습니다. 호텔을 기준으로 선택해 주세요.'),{timeout:8000});
  };
  return options=>{
    if(stops && stops[1].id===options.hotel && stops[2].id===options.secondHotel)return;
    stops=[airport,get(options.hotel),get(options.secondHotel)];
    origin.innerHTML=selectOptions([...stops.slice(1).map(v=>[v.id,v.short]),...user?[['me','내 위치']]:[]]);
    const url='https://www.google.com/maps/dir/?'+new URLSearchParams({api:1,origin:airport.english,destination:airport.english,waypoints:stops.slice(1).map(v=>v.english).join('|'),travelmode:'driving'});
    $('#map-route').innerHTML=`<div>${[...stops,airport].map(v=>`<button data-pin="${v.id}">${v.short}</button>`).join(' → ')}</div>${link(url,'전체 길찾기 ↗')}`;
    refresh();
  };
}
