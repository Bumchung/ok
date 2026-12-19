// Travel facts checked on 2026-12-19. Price calculations live in budget-core.mjs.
// All flight times are local; other itinerary times are planning suggestions.

export const recommendation = {
  route: 'DIRECT',
  title: '두 가족에게는 지난 경유와 싼야 5박을 권합니다.',
  body: '첫날 싼야에 도착해 두 숙소에서 5박합니다. 홍콩에서 하룻밤을 보내는 일정보다 짐을 한 번 덜 싸고, 다음 날 아침에는 세 아이와 숙소에서 느긋하게 보낼 수 있습니다.',
  counterargument: '디즈니가 이번 여행의 목적이라면 홍콩 1박을 고를 이유가 있습니다. 다만 오후에만 공원을 이용하고 다음 날 아침 비행기를 타야 하므로 놀이와 휴식 시간을 함께 줄여야 합니다.',
};

export const routes = {
  DIRECT: {
    label: '지난 경유',
    subtitle: '지난 1회 경유, 싼야 두 호텔에서 5박',
    legs: [
      { label: '12/27 인천 → 지난', flight: 'SC8014', depart: '08:45', arrive: '09:35', duration: '1시간 50분' },
      { label: '12/27 지난 → 싼야', flight: 'SC8014', depart: '10:55', arrive: '14:30', duration: '3시간 35분' },
      { label: '1/1 싼야 → 지난', flight: 'SC8013', depart: '14:55', arrive: '18:25', duration: '3시간 30분' },
      { label: '1/1 지난 → 인천', flight: 'SC8013', depart: '20:15', arrive: '22:50', duration: '1시간 35분' },
    ],
    travelTime: '가는 날 6시간 45분, 오는 날 6시간 55분입니다. 왕복 13시간 40분에는 지난 대기가 포함되며 공항 이동과 수속은 빠져 있습니다.',
    takeoffs: '왕복 4회입니다. 가는 날과 오는 날 각각 2번 이륙합니다.',
    immigration: '중국 입국과 출국은 지난에서 진행할 것으로 예상합니다. 기내 대기 여부와 수하물 처리까지 항공사에 확인해야 합니다.',
    lccLegs: '없습니다. 왕복 모두 산둥항공입니다.',
    kids: '첫날 싼야에 도착하면 이튿날 아침에 공항에 갈 필요가 없습니다. 지난 공항에서 기다릴 때를 대비해 간식과 색칠할 책을 챙깁니다.',
    sourceIds: ['sc8014', 'sc8014-stop', 'sc8013', 'shandong-conditions'],
  },
  HK: {
    label: '홍콩 경유',
    subtitle: '디즈니 호텔 1박, 싼야 4박',
    legs: [
      { label: '12/27 인천 → 홍콩', flight: 'CX417', depart: '10:00', arrive: '13:15', duration: '4시간 15분' },
      { label: '12/28 홍콩 → 싼야', flight: 'UO250', depart: '08:45', arrive: '10:30', duration: '1시간 45분' },
      { label: '1/1 싼야 → 지난', flight: 'SC8013', depart: '14:55', arrive: '18:25', duration: '3시간 30분' },
      { label: '1/1 지난 → 인천', flight: 'SC8013', depart: '20:15', arrive: '22:50', duration: '1시간 35분' },
    ],
    travelTime: '인천 출발부터 싼야 도착까지 홍콩 1박을 포함해 25시간 30분이며 귀국은 6시간 55분입니다. 비행과 지난 대기만 합치면 왕복 12시간 55분입니다.',
    takeoffs: '왕복 4회입니다. 홍콩까지 1회, 싼야까지 1회, 귀국 때 2회입니다.',
    immigration: '홍콩에서 입국과 출국, 싼야에서 중국 입국 절차를 밟습니다. 귀국 때 중국 출국 지점은 지난으로 예상하며 항공사 확인이 필요합니다.',
    lccLegs: '홍콩 → 싼야 1구간이 HK Express입니다. 선택한 운임의 수하물 조건을 확인합니다.',
    kids: '디즈니랜드에서는 4살, 6살, 7살이 함께 탈 수 있는 놀이기구부터 고릅니다. 다음 날 아침 비행기를 타야 하니 저녁은 일찍 마칩니다.',
    sourceIds: ['cx417', 'uo250', 'sc8013', 'hkexpress-baggage', 'disney-hotel-service'],
  },
};

const flightNote = '항공편은 수집 당시 시간표이며 발권 전 다시 확인합니다. 식사와 휴식 시각은 제안입니다.';
const stayNote = '아래 시각은 제안입니다. 수영장 운영과 날씨에 따라 오전과 오후 활동을 바꿉니다.';
const returnDay = {
  date: '2027-01-01',
  weekday: '금',
  title: '오전에는 짐을 챙기고 귀국합니다.',
  events: [
    { time: '08:00', text: '아침을 먹고 객실에서 짐을 챙깁니다.' },
    { time: '11:00', text: '이동을 시작하는 안입니다. 숙소 위치와 항공사 수속 마감에 맞춰 출발을 앞당깁니다.' },
    { time: '14:55 → 18:25', text: 'SC8013으로 싼야에서 지난으로 이동합니다.' },
    { time: '20:15 → 22:50', text: '같은 편명으로 지난에서 인천으로 이동합니다.' },
  ],
  rest: '오전에는 짐을 챙기는 동안 아이들이 방에서 쉽니다. 지난에서는 간식을 먹고 다음 비행 전에 가볍게 걷습니다.',
  note: flightNote,
  sourceIds: ['sc8013'],
};

export const itineraries = {
  DIRECT: [
    {
      date: '2026-12-27', weekday: '일', title: '첫날은 싼야 도착과 휴식에 씁니다.',
      events: [
        { time: '출발 전', text: '인천공항 카운터에서 수속합니다. 개장 시각과 권장 도착 시각은 항공사에 확인합니다.' },
        { time: '08:45 → 09:35', text: 'SC8014로 인천에서 지난으로 이동합니다.' },
        { time: '10:55 → 14:30', text: '지난에서 싼야로 이동합니다.' },
        { time: '도착 뒤', text: '숙소로 이동해 체크인합니다. 저녁은 호텔 가까이에서 먹습니다.' },
      ],
      rest: '지난에서 싼야로 가는 동안 4살 아이가 졸리면 낮잠을 재웁니다. 6살과 7살은 그림책을 보거나 색칠 놀이를 합니다.',
      note: flightNote, sourceIds: ['sc8014', 'sc8014-stop'],
    },
    {
      date: '2026-12-28', weekday: '월', title: '첫 온전한 하루는 숙소에 머뭅니다.',
      events: [
        { time: '09:00', text: '아침을 먹고 숙소 안을 천천히 둘러봅니다.' },
        { time: '10:00', text: '날씨가 맞으면 가족 수영장이나 해변에서 짧게 놉니다.' },
        { time: '12:00', text: '점심을 먹고 객실로 돌아갑니다.' },
        { time: '15:30', text: '아이 컨디션에 따라 산책하거나 객실에서 놉니다.' },
      ],
      rest: '13:00~15:00에는 객실에서 쉽니다. 4살 아이가 낮잠을 자면 6살과 7살은 보호자와 그림을 그리거나 책을 봅니다.',
      note: stayNote, sourceIds: [],
    },
    {
      date: '2026-12-29', weekday: '화', title: '외출은 오전 한 번만 넣습니다.',
      events: [
        { time: '09:00', text: '가까운 해변 산책이나 숙소의 가족 프로그램 중 하나를 고릅니다.' },
        { time: '12:00', text: '숙소로 돌아와 점심을 먹습니다.' },
        { time: '15:30', text: '쉬고 나서 수영장이나 객실에서 놉니다.' },
        { time: '18:00', text: '두 가족이 함께 저녁을 먹습니다.' },
      ],
      rest: '13:00~15:00에 4살 아이가 더 쉬고 싶어 하면 어른 한 명이 함께 남고, 6살과 7살은 다른 어른과 산책합니다.',
      note: stayNote, sourceIds: [],
    },
    {
      date: '2026-12-30', weekday: '수', title: '마음에 들었던 놀이를 한 번 더 합니다.',
      events: [
        { time: '09:00', text: '전날 아이가 좋아했던 활동을 고릅니다.' },
        { time: '12:00', text: '점심을 먹고 객실에서 쉽니다.' },
        { time: '15:30', text: '날씨가 흐리면 실내에서 놀고 맑으면 짧게 산책합니다.' },
        { time: '18:00', text: '저녁을 일찍 먹고 숙소로 돌아갑니다.' },
      ],
      rest: '13:00~15:00에는 각자 쉬거나 조용히 놉니다. 저녁 뒤에는 외출을 잡지 않습니다.',
      note: stayNote, sourceIds: [],
    },
    {
      date: '2026-12-31', weekday: '목', title: '마지막 밤에는 호텔 가까이에서 보냅니다.',
      events: [
        { time: '09:00', text: '수영이나 산책을 짧게 즐깁니다.' },
        { time: '12:00', text: '점심을 먹고 귀국 짐을 챙깁니다.' },
        { time: '15:30', text: '객실에서 쉬거나 가족사진을 남깁니다.' },
        { time: '저녁', text: '갈라 디너를 선택했다면 확정된 시작 시각에 맞춥니다. 선택하지 않았다면 일반 식사 가능 여부를 확인합니다.' },
      ],
      rest: '13:00~15:00에는 일정을 비워 둡니다. 세 아이 중 먼저 졸린 아이가 있으면 보호자와 함께 방으로 돌아갑니다.',
      note: '갈라 디너의 의무 여부와 아동 요금은 호텔 답변을 받아야 합니다. 이 일정은 카운트다운 관람을 전제로 하지 않습니다.',
      sourceIds: [],
    },
    { ...returnDay },
  ],
  HK: [
    {
      date: '2026-12-27', weekday: '일', title: '디즈니랜드는 오후에 짧게 즐깁니다.',
      events: [
        { time: '10:00 → 13:15', text: 'CX417로 인천에서 홍콩으로 이동합니다.' },
        { time: '입국 뒤', text: '디즈니 호텔로 이동해 짐을 맡깁니다. 객실을 일찍 쓸 수 있는지는 호텔에 확인합니다.' },
        { time: '오후', text: '아이 컨디션을 보고 디즈니랜드에 들어갑니다. 가까운 구역부터 둘러봅니다.' },
        { time: '저녁', text: '공원이나 호텔에서 식사한 뒤 이른 취침을 준비합니다.' },
      ],
      rest: '입장 전에 세 아이의 키와 놀이기구별 탑승 조건을 확인합니다. 4살 아이가 지치면 보호자와 쉬고, 6살과 7살은 다른 어른과 가까운 구역을 둘러봅니다.',
      note: '파크 운영시간과 공연 시각은 방문일 공식 달력으로 확인합니다. 야간 공연 관람을 일정에 고정하지 않습니다.',
      sourceIds: ['cx417', 'disney-dated-ticket', 'disney-hotel-service'],
    },
    {
      date: '2026-12-28', weekday: '월', title: '아침에 싼야로 이동하고 오후에는 쉽니다.',
      events: [
        { time: '이른 아침', text: '체크아웃하고 홍콩공항으로 이동합니다. 차량 출발 시각은 항공사 권장 도착 시각에 맞춥니다.' },
        { time: '08:45 → 10:30', text: 'UO250으로 홍콩에서 싼야로 이동합니다.' },
        { time: '입국 뒤', text: '숙소로 이동해 점심을 먹습니다. 이른 객실 배정은 별도로 요청합니다.' },
        { time: '입실 뒤', text: '짐을 풀고 숙소에서 쉽니다.' },
      ],
      rest: '13:00~15:00 휴식을 목표로 하되 객실 준비가 늦으면 호텔이 안내한 조용한 공간에서 쉽니다.',
      note: flightNote, sourceIds: ['uo250', 'hkexpress-baggage'],
    },
    {
      date: '2026-12-29', weekday: '화', title: '이동 없는 하루를 보냅니다.',
      events: [
        { time: '09:00', text: '아침을 먹고 숙소 시설을 둘러봅니다.' },
        { time: '10:00', text: '날씨가 맞으면 가족 수영장에서 짧게 놉니다.' },
        { time: '12:00', text: '점심을 먹고 객실로 돌아갑니다.' },
        { time: '15:30', text: '산책이나 실내 놀이 중 아이가 원하는 것을 고릅니다.' },
      ],
      rest: '13:00~15:00에는 객실에서 쉽니다. 4살 아이가 낮잠을 자면 6살과 7살은 보호자와 그림을 그리거나 책을 봅니다.',
      note: stayNote, sourceIds: [],
    },
    {
      date: '2026-12-30', weekday: '수', title: '가까운 외출 한 번만 계획합니다.',
      events: [
        { time: '09:00', text: '가까운 해변 산책이나 숙소 프로그램 중 하나를 고릅니다.' },
        { time: '12:00', text: '숙소에서 점심을 먹습니다.' },
        { time: '15:30', text: '쉬고 나서 수영장이나 객실에서 놉니다.' },
        { time: '18:00', text: '두 가족이 함께 저녁을 먹습니다.' },
      ],
      rest: '13:00~15:00에는 객실에서 쉽니다. 더 놀고 싶은 아이는 보호자와 숙소 안을 산책합니다.',
      note: stayNote, sourceIds: [],
    },
    {
      date: '2026-12-31', weekday: '목', title: '마지막 밤에는 휴식과 귀국 준비를 먼저 합니다.',
      events: [
        { time: '09:00', text: '숙소에서 좋아했던 놀이를 한 번 더 합니다.' },
        { time: '12:00', text: '점심을 먹고 귀국 짐을 챙깁니다.' },
        { time: '15:30', text: '객실에서 쉬거나 가족사진을 남깁니다.' },
        { time: '저녁', text: '예약한 갈라 디너나 일반 저녁 식사를 합니다. 아이 취침 시각에 맞춰 마칩니다.' },
      ],
      rest: '13:00~15:00은 쉬는 시간입니다. 다음 날 귀국에 대비해 늦은 외출은 잡지 않습니다.',
      note: '갈라 디너의 의무 여부와 아동 요금은 호텔 답변을 받아야 합니다. 이 일정은 카운트다운 관람을 전제로 하지 않습니다.',
      sourceIds: [],
    },
    { ...returnDay },
  ],
};

export const checklist = [
  {
    id: 'passports', title: '아이 여권과 항공권의 영문 이름을 맞춥니다.',
    body: '여권 유효기간과 각 입국지의 적용 조건을 확인합니다. 주한중국대사관은 한국을 포함한 무비자 정책을 2028년 말까지 연장했다고 공지했으며 체류기간과 여권 종류는 출발 전 다시 확인합니다.',
    sourceIds: ['china-visa', 'shandong-conditions'],
  },
  {
    id: 'counter', title: '산둥항공은 공항 카운터 수속을 전제로 준비합니다.',
    body: '한국 여권으로 온라인 체크인이 안 됐다는 탑승 후기가 있습니다. 공식적인 적용 범위와 당일 카운터 개장 시각은 항공사에 확인합니다.',
    sourceIds: ['shandong-checkin-report', 'shandong-conditions'],
  },
  {
    id: 'jinan', title: '지난에서 입국과 수하물 처리를 먼저 확인합니다.',
    body: '같은 편명이어도 경유 때 내려야 하는지 항공사에 묻습니다. 중국 입출국 심사 지점과 짐을 찾아 다시 부치는지도 왕복 각각 확인합니다.',
    sourceIds: ['sc8014', 'sc8013', 'shandong-conditions'],
  },
  {
    id: 'bags', title: 'HK Express 수하물은 항공권을 살 때 고릅니다.',
    body: '공식 안내의 20kg 추가 요금은 최초 예약 때 HKD 310이며 공항에서는 HKD 600입니다. Essential처럼 위탁수하물이 포함된 운임을 골랐다면 같은 짐을 중복 구매하지 않습니다.',
    sourceIds: ['hkexpress-baggage'],
  },
  {
    id: 'apdt', title: '홍콩 출국세는 실제 낸 금액의 환급 조건을 확인합니다.',
    body: '항공편으로 입국해 같은 날이나 다음 날 출국하면 별도 발권이어도 면제 대상이 될 수 있습니다. 출국세를 냈다면 두 탑승권과 영수증을 보관하고 출국 뒤 28일 이내 환급을 신청합니다.',
    sourceIds: ['hk-departure-tax', 'hk-tax-refund'],
  },
  {
    id: 'disney-seven', title: '디즈니 입장권은 12월 27일로 지정합니다.',
    body: '4살, 6살, 7살 모두 아동권 대상입니다. 두 가족이 함께 사면 성인권 4장과 아동권 3장이 필요합니다. 공식 사이트에서 날짜를 지정해 구매하면 방문 예약도 함께 됩니다.',
    sourceIds: ['disney-dated-ticket', 'disney-child-ticket'],
  },
  {
    id: 'mobile', title: '중국에서 쓸 앱은 통신 상품 안내에서 확인합니다.',
    body: '중국 본토에서는 구글 등 일부 해외 서비스 접속이 제한됩니다. 한국 통신사 로밍이나 해외 경유 eSIM을 비교하고 필요한 앱의 접속 조건을 판매처에 확인합니다.',
    sourceIds: ['china-internet'],
  },
  {
    id: 'rosewood-kids', title: '로즈우드 4박 혜택과 아이들 조식비를 확인합니다.',
    body: 'More Rosewood는 지정 스위트에서 연속 3박을 결제하면 4번째 밤이 무료입니다. 법정 공휴일은 제외되므로 1월 1일 퇴실 일정에도 적용되는지 묻습니다. 4살은 조식이 포함되고 6살과 7살은 침대 선택에 따라 조식비가 달라집니다.',
    sourceIds: ['rosewood-offer'],
  },
  {
    id: 'child-seats', title: '세 아이의 항공 좌석을 각각 예약합니다.',
    body: '우리 가족은 6살 한 명, 김윤중 님 가족은 7살과 4살 두 명을 소아로 선택합니다. 구간마다 성인 4명과 소아 3명의 좌석을 예약하고 아이들이 보호자 옆에 앉을 수 있는지 확인합니다.',
    sourceIds: ['shandong-conditions', 'cathay-children', 'hkexpress-children'],
  },
  {
    id: 'gala', title: '12월 31일 갈라 디너는 예약 전에 묻습니다.',
    body: '숙박 요금에 포함되는지와 의무 구매인지 호텔에 확인합니다. 아동 연령별 요금과 일반 식사 가능 여부까지 답변을 받아야 실제 예산을 확정할 수 있습니다.',
    sourceIds: [],
  },
];

export const climate = {
  summary: '싼야는 낮에 가벼운 옷을 입고 홍콩은 겉옷을 챙기는 안이 맞습니다.',
  note: '싼야는 12월 한 달, 홍콩은 12월 21~31일의 평년값이라 강수량의 집계기간이 다릅니다. 관측 연도도 다르며 이번 여행의 예보는 출발 직전에 확인합니다.',
  cities: [
    {
      key: 'sanya', name: '싼야', period: '12월 월평년 / 1971~2000년',
      high: 26.6, low: 19.0, mean: 22.1, rain: 10.7,
      body: '강수량은 12월 한 달의 합계 평균입니다. 중국기상국이 운영하는 중국천기망의 공개 기후표를 사용했으며 바람과 수온에 따라 물놀이 여부를 정합니다.',
      sourceIds: ['sanya-climate', 'sanya-climate-table'],
    },
    {
      key: 'hongkong', name: '홍콩', period: '12월 21~31일 평년 / 1991~2020년',
      high: 19.6, low: 15.2, mean: 17.3, rain: 8.9,
      body: '강수량은 12월 하순 11일의 합계 평균입니다. 아침 공항 이동과 저녁 산책에 입을 겉옷을 준비합니다.',
      sourceIds: ['hongkong-climate'],
    },
  ],
};

export const sources = [
  { id: 'sc8014', group: '항공과 공항', title: 'FlyTeam: SC8014 겨울 시간표', url: 'https://flyteam.jp/en/flightnumber/SC8014', verified: true, note: '2026-12-14 OAG 시간표를 12/19 대조했습니다. 12/15~3/27 적용 구간입니다.' },
  { id: 'sc8014-stop', group: '항공과 공항', title: 'Avionio: SC8014 지난 → 싼야 구간', url: 'https://www.avionio.com/en/flight/sc-8014', verified: true, note: '지난 출발 10:55, 싼야 도착 14:30을 보조 대조했습니다. 실시간 페이지의 날짜는 변합니다.' },
  { id: 'sc8013', group: '항공과 공항', title: 'FlyTeam: SC8013 겨울 시간표', url: 'https://flyteam.jp/en/flightnumber/SC8013', verified: true, note: '2026-12-14 OAG 시간표를 12/19 대조했습니다. 지난 경유 귀국편의 두 구간입니다.' },
  { id: 'cx417', group: '항공과 공항', title: 'FlyTeam: CX417 인천 → 홍콩', url: 'https://flyteam.jp/en/flightnumber/CX417', verified: true, note: '12/27 적용 시간표와 수집한 Trip.com 항공권의 시각을 대조했습니다.' },
  { id: 'uo250', group: '항공과 공항', title: 'FlightMapper: UO250 홍콩 → 싼야', url: 'https://info.flightmapper.net/flight/HK_Express_UO_250', verified: true, note: '10/26부터 월요일 08:45 출발이 표기됩니다. 터미널은 이 자료에 의존하지 않습니다.' },
  { id: 'shandong-conditions', group: '항공과 공항', title: '산둥항공: 여객 운송 약관', url: 'https://www.sda.cn/en/article/3195.html', verified: true, note: '여행일 기준 소아 연령과 보호자 동반 조건을 확인합니다.' },
  { id: 'cathay-children', group: '항공과 공항', title: '캐세이퍼시픽 소아 예약', url: 'https://flights.cathaypacific.com/ko_KR.html', verified: true, note: '항공편 검색에서 만 2~11세는 어린이로 선택합니다.' },
  { id: 'shandong-checkin-report', group: '항공과 공항', title: '탑승 후기: 한국 여권과 산둥항공 체크인', url: 'https://www.trvlogue.com/ko/shandong-airlines-incheon-jinan', verified: true, note: '2026-10-29 개인 후기입니다. 온라인 수속 불가 경험이며 공식 규정으로 단정하지 않습니다.' },
  { id: 'hkexpress-children', group: '항공과 공항', title: 'HK Express 소아 운임 규정', url: 'https://www.hkexpress.com/en/plan-your-trip/fare-categories/fare-rules', verified: true, note: '세 아이 모두 소아 운임 대상입니다.' },
  { id: 'hkexpress-baggage', group: '항공과 공항', title: 'HK Express: 위탁수하물', url: 'https://www.hkexpress.com/en-HK/plan-your-trip/baggage/checked-baggage', verified: true, note: 'Essential의 20kg 포함 조건과 구매 단계별 수하물 요금을 확인했습니다.' },
  { id: 'hk-departure-tax', group: '입국과 출국', title: '홍콩 민항처: 항공 여객 출국세', url: 'https://www.cad.gov.hk/english/departure_tax.html', verified: true, note: '같은 날이나 다음 날 항공편으로 떠나는 환승객의 면제 조건입니다. 12세 미만은 면제 대상입니다.' },
  { id: 'hk-tax-refund', group: '입국과 출국', title: '홍콩공항: 출국세 환급 신청', url: 'https://www.apdtrefund.hk/en/', verified: true, note: '출국 뒤 28일 이내 신청하며 항공권 영수증과 두 탑승권을 보관합니다. 예상 환급액은 예산에서 미리 빼지 않습니다.' },
  { id: 'china-visa', group: '입국과 출국', title: '주한중국대사관: 무비자 정책 연장 공지', url: 'https://kr.china-embassy.gov.cn/kor/zhjl/202612/t20261211_12077926.htm', verified: true, note: '2026-12-11 공지에서 한국 포함 정책이 2028-12-31까지 연장된다고 명시합니다. 세부 입국 조건은 별도 확인합니다.' },
  { id: 'china-internet', group: '통신', title: '영국 외교부: 중국 인터넷 이용 안내', url: 'https://www.gov.uk/foreign-travel-advice/china/safety-and-security', verified: true, note: '구글 등 일부 서비스 제한을 확인했습니다. 특정 로밍이나 eSIM의 우회 접속을 보장하는 자료는 아닙니다.' },
  { id: 'disney-dated-ticket', group: '디즈니와 호텔', title: '홍콩 디즈니랜드: 날짜 지정 입장권', url: 'https://www.hongkongdisneyland.com/faq/park/park-reservation-companion/', verified: true, note: '공식 사이트에서 날짜를 지정해 구매할 때 방문 예약도 함께 됩니다.' },
  { id: 'disney-child-ticket', group: '디즈니와 호텔', title: '홍콩 디즈니랜드 아동 입장권', url: 'https://www.hongkongdisneyland.com/ko/faq/online-ticket-sales/buying-ticket-online/', verified: true, note: '공식 입장권 안내에 따르면 아동권 대상은 3~11세입니다.' },
  { id: 'disney-hotel-service', group: '디즈니와 호텔', title: '홍콩 디즈니랜드: 호텔 서비스 변경 공지', url: 'https://www.hongkongdisneyland.com/en-ca/dining/hong-kong-disneyland-hotel/grand-salon/', verified: true, note: 'Disneyland Hotel은 2026-10-12부터 전체 휴업 공지가 있습니다. Explorers Lodge와 Hollywood Hotel은 운영한다고 안내합니다.' },
  { id: 'rosewood-offer', group: '디즈니와 호텔', title: 'Rosewood Sanya: More Rosewood 조건', url: 'https://www.rosewoodhotels.com/en/sanya/offers/more-rosewood', verified: true, note: '지정 스위트 혜택이며 유효기간은 2026-12-31까지입니다. 조식에 포함되는 아동은 6세 미만입니다.' },
  { id: 'sanya-climate', group: '날씨', title: '중국천기망: 싼야 기후 안내', url: 'https://www.weather.com.cn/cityintro/101310201.shtml', verified: true, note: '페이지에 실린 공식 1971~2000년 기후표를 읽었습니다. 최근 30년이나 12월 하순만의 값은 아닙니다.' },
  { id: 'sanya-climate-table', group: '날씨', title: '중국천기망: 싼야 월별 기후표 원문', url: 'https://www.weather.com.cn/m/i/climate/chn/101310201.jpg', verified: true, note: '12월 열의 평균 최고, 최저, 평균기온과 월강수량입니다. 표 이미지는 재게시하지 않고 원문으로 연결합니다.' },
  { id: 'hongkong-climate', group: '날씨', title: '홍콩천문대: 1991~2020년 순별 평년값', url: 'https://www.hko.gov.hk/en/cis/normal/1991_2020/10day_normal.htm', verified: true, note: '12월 21~31일 열을 사용했습니다. 강수량은 해당 11일의 합계 평균입니다.' },
];
