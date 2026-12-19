// Scores and counts are platform totals. Comments are selected Chinese-language
// experiences, independent of those totals. See research/REVIEWS.md.
const hotel = id => `https://hotels.ctrip.com/hotels/${id}.html`;
const sight = id => `https://you.ctrip.com/sight/sanya61/${id}.html`;

export const reviews = {
  atlantis: {
    url:hotel(14249344), score:4.7, count:90373, scores:[4.8,4.7,4.8,4.7],
    liked:'어린이 전용 얕은 풀이 좋았고, 아이가 수족관 공연에 푹 빠졌어요.',
    note:'워터파크에서 객실까지 멀어 놓고 온 물건을 가지러 가기 불편했어요.',
  },
  mandarin: {
    url:hotel(345082), score:4.7, count:14573, scores:[4.7,4.5,4.8,4.6],
    liked:'바다가 보이는 온수풀에서 수영할 때 전망이 좋았어요.',
    note:'수영장 바닥에 발이 닿으면 조금 불편했어요.',
  },
  ritz: {
    url:hotel(345101), score:4.7, count:17005, scores:[4.7,4.5,4.7,4.6],
    liked:'어른끼리 할 활동도, 아이와 함께할 프로그램도 다양했어요.',
    note:'활동 공지가 늦게 바뀌어 이미 지난 일정이 많이 남아 있었어요.',
  },
  rosewood: {
    url:hotel(8627044), score:4.8, count:13526, scores:[4.8,4.8,4.8,4.8],
    liked:'인공 해변과 인피니티 풀이 예뻤고 아침에 아이용 이유식 메뉴도 있었어요.',
    note:'겨울에는 건물 안으로 바람이 세게 통해서 불편했어요.',
  },
  edition: {
    url:hotel(6007926), score:4.8, count:16916, scores:[4.8,4.7,4.8,4.7],
    liked:'머무는 동안 가족 수영장에서 매일 거품 파티가 열려 아이가 즐겁게 놀았어요.',
    note:'활동은 다양했지만 어린이 놀이 공간은 주로 어린아이에게 맞았어요.',
  },
  aquaventure: {
    url:sight(4277350), score:4.9, count:49176,
    liked:'아이가 수영장과 미끄럼틀을 특히 좋아했어요.',
    note:'인기 시설은 조금 기다렸지만 전반적으로 순조롭게 탔어요.',
  },
  'lost-chambers': {
    url:sight(4279349), score:4.7, count:38783,
    liked:'아이가 가오리에 반했고 인어 공연도 재미있었어요.',
    note:'수조는 인상적이었지만 전시 공간 자체는 아주 크지 않았어요.',
    extra:[sight(4277350),'워터파크 페이지에 실린 수족관 후기'],
  },
  'yalong-beach': {
    site:'가오더지도', url:'https://ranks.amap.com/recommend/natural_scenic-Sanya-family', score:4.7,
    scope:'야룽베이 해변의 천하제일만 구역 기준입니다.',
    liked:'어르신과 아이를 데리고 종일 앉아 쉬기 편했어요.',
    note:'한낮에는 무척 더워서 해변에 사람이 드물었어요.',
  },
  nanshan: {
    url:sight(3227), score:4.7, count:34251,
    liked:'넓은 공원 안을 관광차로 이동하기 편했어요.',
    note:'연휴에는 사람이 많아 줄을 오래 섰어요.',
  },
  'tianya-haijiao': {
    url:sight(3222), score:4.5, count:37352,
    liked:'해 질 무렵 해변을 걷다가 톈야서점에서 쉬기 좋았어요.',
    note:'출구까지 상점들을 지나 한참 걸어야 했어요.',
  },
  wuzhizhou: {
    url:sight(3244), score:4.6, count:62669,
    liked:'관광차가 포함된 표를 사면 걷는 수고를 덜 수 있어요.',
    note:'가족 캠프에서 표를 받는 곳과 관람 경로 안내가 더 분명했으면 했어요.',
  },
  luhuitou: {
    url:sight(3230), score:4.7, count:25014,
    liked:'전동차 덕분에 언덕을 오를 때 힘을 아꼈어요.',
    note:'낮에는 햇볕이 강해 일몰을 보러 너무 일찍 갈 필요는 없었어요.',
  },
  'coconut-corridor': {
    url:sight(3225), score:4.6, count:929,
    liked:'싼야베이를 따라 걷거나 자전거를 타기 편했어요.',
    note:'해 질 무렵에는 노을 사진을 찍으려고 멈춰 서는 사람이 많았어요.',
  },
  cdf: {
    site:'취날', url:'https://touch.go.qunar.com/poi/7528706', score:3.8, count:937,
    scope:'2018년에 올라온 후기입니다. 지금과 다를 수 있어요.',
    liked:'해외 브랜드가 다양해 한곳에서 둘러보기 좋았어요.',
    note:'화장품 매대는 사람들로 붐볐어요.',
  },
  yanoda: {
    url:'https://you.ctrip.com/sight/baoting1009/55820.html', score:4.6, count:15131,
    liked:'숲길을 걸으며 열대 식물에 관한 설명을 읽는 재미가 있었어요.',
    note:'입장료 외에 따로 돈을 내야 하는 체험이 많았어요.',
  },
};

export function rating(id) {
  const { score, count, site } = reviews[id];
  return `<span class="rating"><b><span aria-hidden="true">★</span> ${score.toFixed(1)}</b>
    <small>${site || '씨트립'}${count ? ' '+count.toLocaleString('ko-KR')+'건' : ''}</small></span>`;
}

export function travelerNotes(id, link) {
  const r = reviews[id];
  return `<div class="traveler-notes" data-review="${id}">
    <div class="review-line">${rating(id)}${link(r.url, '중국어 후기 ↗')}</div>
    ${r.scope ? `<small>${r.scope}</small>` : ''}
    <dl><div><dt>호평</dt><dd>${r.liked}</dd></div><div><dt>참고</dt><dd>${r.note}</dd></div></dl>
    ${r.extra ? link(r.extra[0], r.extra[1]+' ↗') : ''}
  </div>`;
}

export function compareReviews(ids, hotels) {
  return `<summary>씨트립 호텔 평점 비교 <small>5점 만점</small></summary>
    <table aria-label="씨트립 전체 투숙객의 호텔별 평점">
      <thead><tr><th scope="col">호텔</th>${['종합','청결','시설','환경','서비스'].map(title=>`<th scope="col">${title}</th>`).join('')}</tr></thead>
      <tbody>${ids.map(id=>`<tr>
        <th scope="row"><a href="#review-${id}">${hotels[id].short}</a></th>
        ${[reviews[id].score,...reviews[id].scores].map(n=>`<td>${n.toFixed(1)}</td>`).join('')}
      </tr>`).join('')}</tbody>
    </table>
    <p class="hint">2026. 12. 19. 조회한 전체 투숙객 평점입니다. 호텔 이름을 누르면 중국어 후기 요약을 볼 수 있어요. 작성자 국적은 확인되지 않았습니다.</p>`;
}
