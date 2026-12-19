import { $, money } from './guide.mjs';
import { calculateBudget, withCnyRate } from './budget-core.mjs';

const rateText = r=>r.toFixed(2)+'원';
const shortDate = s=>s.slice(5).replace('-','/');
function historyChart(history) {
  const first=history[0], last=history.at(-1);
  const lo=Math.min(...history.map(v=>v.base)),hi=Math.max(...history.map(v=>v.base));
  const points=history.map(({base},i)=>[6+388*i/(history.length-1),79-(base-lo)/(hi-lo||1)*65]);
  const delta = last.base-first.base;
  $('#trend-title').innerHTML=`<small>1위안 / ${shortDate(first.date)} – ${shortDate(last.date)}</small><b>${rateText(last.base)}</b> <span>${delta===0?'기간 중 변동 없음':(delta>0?'+':'')+rateText(delta)}</span>`;
  if (hi!==lo && delta===0) $('#trend-title span').textContent='첫날과 같음';
  const path=points.map(p=>p.join(',')).join(' ');
  $('#chart').innerHTML=`<svg viewBox="0 0 400 92" preserveAspectRatio="none" role="img" aria-label="${shortDate(first.date)}부터 ${shortDate(last.date)}까지 원화 기준 위안화 매매기준율">
    <defs><linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1d77ff" stop-opacity=".18"/><stop offset="1" stop-color="#1d77ff" stop-opacity=".01"/></linearGradient></defs>
    <path d="M6 14h388M6 46h388M6 79h388" stroke="var(--line)" stroke-dasharray="3 3"/>
    <polygon points="6,91 ${path} 394,91" fill="url(#wash)"/>
    <polyline points="${path}" stroke="#1d77ff" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" fill="none" vector-effect="non-scaling-stroke"/>
  </svg>${points.map(([x,y],i)=>`<button type="button" style="left:${x/4}%;top:${y/92*100}%" data-point="${i}" aria-label="${history[i].date} ${rateText(history[i].base)}"></button>`).join('')}`;
  function highlight(i) {
    $('#chart [aria-pressed="true"]')?.removeAttribute('aria-pressed');
    $(`[data-point="${i}"]`).setAttribute('aria-pressed','true');
    const row=history[i];
    $('#chart-legend').textContent=`${row.date} ${row.cashBuy?'매매기준율':'ECB 기준환율'} ${rateText(row.base)}${row.cashBuy?' / 현찰 살 때 '+rateText(row.cashBuy):''}`;
  }
  $('#chart').onpointermove=e=>{
    const box=$('#chart').getBoundingClientRect();
    highlight(Math.max(0,Math.min(history.length-1,Math.round(((e.clientX-box.left)/box.width*400-6)/388*(history.length-1)))));
  };
  $('#chart').onfocusin=$('#chart').onclick=e=>{if(e.target.dataset.point)highlight(Number(e.target.dataset.point));};
  highlight(history.length-1);
  $('#chart-min').textContent=`최저 ${rateText(lo)} (${shortDate(history.find(v=>v.base===lo).date)})`;
  $('#chart-max').textContent=`최고 ${rateText(hi)} (${shortDate(history.find(v=>v.base===hi).date)})`;
}

export function setupExchange(original,bank,link,onChange) {
  const kb=bank.comparison;
  const presetRates=[
    [bank.base,'우리 매매기준율'],[bank.cashBuy,'우리 현찰'],[kb.cashBuy,'KB 현찰'],[original.fx.rates.CNY,'기존 ECB'],
  ];
  const rates = $('#cny-rate');
  const baseline=withCnyRate(original,bank.base);
  let active=bank.base, activeSource='';
  $('#bank-date').textContent=`우리은행 ${bank.date} 기준 / ${bank.announcedAt.slice(5,10).replace('-','/')} ${bank.announcedAt.slice(11,16)} 한국 시각 고시`;
  $('#bank-table').innerHTML=`<table><thead><tr><th>은행</th><th>매매기준율</th><th>현찰 살 때</th><th>현찰 팔 때</th></tr></thead><tbody>
    ${[bank,kb].map(b=>`<tr><td>${b.bank}</td><td>${rateText(b.base)}</td><td class="blue">${rateText(b.cashBuy)}</td><td>${rateText(b.cashSell)}</td></tr>`).join('')}</tbody></table>`;
  $('#rate-sources').innerHTML=`${link(bank.source,'우리은행 일별 고시')} ${link(bank.historySource,'우리은행 기간별 조회')} ${link(kb.source,'무역협회 KB 500회차')} ${link('./data/woori.json','조회 기록')}`;
  $('#presets').innerHTML=presetRates.map(([r,label])=>`<button data-rate="${r}">${label} ${r===original.fx.rates.CNY?r.toFixed(4)+'원':rateText(r)}</button>`).join('');
  $('#presets').onclick=e=>{if(e.target.dataset.rate)apply(+e.target.dataset.rate);};
  let series=bank.history, count=22;
  const redraw=()=>historyChart(series.slice(-count));
  $('#cash-date').textContent=bank.date+' 두 은행의 우대 전 고시가 / 1위안';
  const refresh=$('#reload-fx');
  const status=$('#fx-status');
  refresh.onclick=async()=>{
    refresh.disabled=true;
    status.hidden=false;
    status.textContent='ECB 일별 기준환율을 조회하고 있습니다.';
    try {
      const since=new Date(Date.now()-35*86400000).toISOString().slice(0,10);
      const url=`https://api.frankfurter.dev/v1/${since}..?base=CNY&symbols=KRW`;
      const response=await fetch(url,{signal:AbortSignal.timeout(9000),cache:'no-store',referrerPolicy:'no-referrer'});
      if(!response.ok)throw Error();
      const result=await response.json();
      const next=Object.entries(result.rates).map(([date,{KRW}])=>({date,base:KRW}))
        .filter(v=>/^\d{4}-\d{2}-\d{2}$/.test(v.date) && Number.isFinite(v.base) && v.base>0 && v.base<=9999)
        .sort((a,b)=>a.date.localeCompare(b.date)).slice(-22);
      if(result.base!=='CNY' || next.length<5)throw Error();
      const last=next.at(-1);
      series=next;
      $('#series-name').textContent='ECB 기준환율';
      $('#series-actions').hidden=false;
      $('#latest-rate').textContent=rateText(last.base)+' 적용';
      $('#latest-rate').onclick=()=>apply(last.base,'ECB '+last.date);
      status.innerHTML=link(url,'Frankfurter에서 확인한 '+last.date+' 기준')+' / 은행의 현찰 고시가는 그대로입니다.';
      redraw();
    } catch {
      status.textContent='최신 환율을 가져오지 못했습니다. 기존 그래프와 예산을 유지합니다.';
    } finally {refresh.disabled=false;}
  };
  $('#bank-series').onclick=()=>{
    series=bank.history; status.hidden=true;
    $('#series-actions').hidden=true;
    $('#series-name').textContent='우리은행 고시';
    redraw();
  };
  $('#period').onclick=e=>{
    const n=Number(e.target.dataset.period);
    if(!n)return;
    document.querySelectorAll('[data-period]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.period===n)));
    count=n; redraw();
  };
  historyChart(bank.history);
  const cash = $('#cash');
  cash.oninput=()=>{
    const n=cash.valueAsNumber;
    $('#cash-result').textContent = cash.validity.valid && Number.isFinite(n)
      ? `우리은행 ${money(n*bank.cashBuy)} / KB국민은행 ${money(n*kb.cashBuy)}` : '환전할 위안 금액을 정수로 입력하세요.';
  };
  cash.oninput();
  function apply(value,source='') {
    const valid=Number.isFinite(value) && value>=.01 && value<=9999;
    $('#rate-error').hidden=valid;
    rates.setAttribute('aria-invalid',String(!valid));
    if(!valid)return;
    active=value;
    activeSource=source;
    if(document.activeElement!==rates)rates.value=Number(value.toFixed(4));
    onChange(withCnyRate(original,value));
  }
  rates.oninput=()=>apply(rates.valueAsNumber);
  rates.onblur=()=>{rates.value=Number(active.toFixed(4));$('#rate-error').hidden=true;rates.removeAttribute('aria-invalid');};
  $('#rate-minus').onclick=()=>apply(Math.max(.01,+((active-1).toFixed(4))));
  $('#rate-plus').onclick=()=>apply(Math.min(9999,+((active+1).toFixed(4))));
  return {apply, base:bank.base, render(result){
    const diff=result.total-calculateBudget(baseline,result.options).total;
    const name=activeSource || presetRates.find(([r])=>r===active)?.[1] || '직접 입력';
    document.querySelectorAll('[data-rate]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.rate===active)));
    $('#rate-diff').textContent=diff ? `우리은행 기준 대비 ${money(Math.abs(diff))} ${diff>0?'증가':'감소'}` : `${name} 적용 / ${bank.date} 기준`;
    $('#rate-now').textContent=`${name} ${active.toLocaleString('ko-KR',{maximumFractionDigits:4})}원`;
    $('#fx-live-total').textContent=`${$('#result-label').textContent} ${money(result.total)}`;
    $('#rate-minus').disabled=active<=.01;$('#rate-plus').disabled=active>=9999;
  }};
}
