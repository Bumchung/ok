// Sources opened on 2026-12-19. Driving ranges and visiting times are planning estimates.
const maps = (name) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`;

export const places = [
  {
    id: 'aquaventure', name: '아틀란티스 아쿠아벤처',
    conclusion: '어린이 물놀이 구역을 두 아이의 키에 맞춰 고릅니다.',
    body: '야룽베이에서 차로 약 30~50분을 예상하며 오전 늦게 도착해 짧게 이용합니다. Splashers 1~5층은 키 92~122cm만 허용하므로 2살 아이가 이용할 수 있는 시설을 먼저 확인합니다.',
    sourceLabel: '아틀란티스 공식 이용 규정', sourceUrl: 'https://www.atlantissanya.com/terms-property',
    mapUrl: maps('Atlantis Aquaventure Waterpark Sanya'),
  },
  {
    id: 'lost-chambers', name: '로스트 챔버스 아쿠아리움',
    conclusion: '6살과 2살이 함께 물고기를 구경할 수 있습니다.',
    body: '야룽베이에서 차로 약 30~50분을 예상하며 낮잠 뒤 오후에 전시 관람 위주로 들릅니다. 물속 체험은 별도 이용 조건을 확인해야 하므로 이번 일정에서는 관람만 합니다.',
    sourceLabel: '아틀란티스 공식 안내', sourceUrl: 'https://www.atlantissanya.com/marine-and-waterpark/the-lost-chambers-aquarium',
    mapUrl: maps('The Lost Chambers Aquarium Sanya'),
  },
  {
    id: 'yalong-beach', name: '야룽베이 해변',
    conclusion: '차를 오래 타지 않고 두 아이가 모래놀이를 할 수 있습니다.',
    body: '야룽베이 숙소에서 차로 약 5~15분을 예상하며 오전이나 늦은 오후에 가까운 해변을 고릅니다. 물가에서는 보호자가 곁을 지키고 파도가 높으면 모래놀이만 합니다.',
    sourceLabel: '싼야 관광청', sourceUrl: 'https://www.visitsanya.com/destination/yalong-bay',
    mapUrl: maps('Yalong Bay Beach Sanya'),
  },
  {
    id: 'nanshan', name: '난산 문화관광구',
    conclusion: '큰 관음상과 정원을 보며 두 아이와 짧게 걷습니다.',
    body: '야룽베이에서 차로 약 60~90분을 예상하며 오전에 도착해 관음상 주변과 정원만 둘러봅니다. 부지가 넓으므로 두 아이를 데리고 전 구역을 걸으려 하지 않습니다.',
    sourceLabel: '싼야 관광청', sourceUrl: 'https://www.visitsanya.com/destination/nanshan-culture-tourism-zone',
    mapUrl: maps('Nanshan Cultural Tourism Zone Sanya'),
  },
  {
    id: 'tianya-haijiao', name: '톈야하이자오',
    conclusion: '큰 바위를 구경하고 해안길을 짧게 걷기 좋습니다.',
    body: '야룽베이에서 차로 약 50~75분을 예상하며 늦은 오후에 해안 산책을 합니다. 젖은 바위에는 아이들이 올라가지 않도록 합니다.',
    sourceLabel: '싼야 관광청', sourceUrl: 'https://www.visitsanya.com/destination/tianya-haijiao',
    mapUrl: maps('Tianya Haijiao Sanya'),
  },
  {
    id: 'wuzhizhou', name: '우즈저우다오',
    conclusion: '전동카로 둘러보면 두 아이가 걷는 시간을 줄일 수 있습니다.',
    body: '야룽베이에서 선착장까지 차로 약 30~50분을 예상하며 오전에 배를 타되 승선 대기와 항해 시간은 따로 잡습니다. 파도가 높거나 2살 아이가 배 타기를 힘들어하면 방문을 미룹니다.',
    sourceLabel: '싼야 관광청', sourceUrl: 'https://www.visitsanya.com/destination/wuzhizhou-island',
    mapUrl: maps('Wuzhizhou Island Wharf Sanya'),
  },
  {
    id: 'luhuitou', name: '루후이터우 공원',
    conclusion: '사슴 조형물과 바다 전망을 보며 두 아이와 산책합니다.',
    body: '야룽베이에서 차로 약 30~50분을 예상하며 해 지기 전 늦은 오후에 짧게 둘러봅니다. 언덕길에서 2살 아이가 지치면 산책을 마칩니다.',
    sourceLabel: '싼야 관광청', sourceUrl: 'https://www.visitsanya.com/destination/luhuitou-park',
    mapUrl: maps('Luhuitou Park Sanya'),
  },
  {
    id: 'coconut-corridor', name: '싼야베이 코코넛 드림 코리더',
    conclusion: '두 아이의 걸음에 맞춰 해변 산책을 짧게 끊을 수 있습니다.',
    body: '야룽베이에서 차로 약 35~60분을 예상하며 늦은 오후에 야자수 길과 해변을 걷습니다. 산책로가 길어 출발 지점으로 돌아갈 힘을 남겨 둡니다.',
    sourceLabel: '싼야 관광청', sourceUrl: 'https://www.visitsanya.com/destination/sanya-bay',
    mapUrl: maps('Coconut Dream Corridor Sanya'),
  },
  {
    id: 'cdf', name: '하이탕베이 CDF 면세성',
    conclusion: '식사와 짧은 산책을 묶어 두 아이가 쉬어 가는 코스로 씁니다.',
    body: '야룽베이에서 차로 약 35~55분을 예상하며 낮잠 뒤 늦은 오후에 식사 전후로 들릅니다. 단지가 넓으므로 쇼핑 시간을 길게 잡지 않습니다.',
    sourceLabel: '싼야 관광청', sourceUrl: 'https://www.visitsanya.com/19917.html',
    mapUrl: maps('CDF Sanya International Duty Free City'),
  },
  {
    id: 'yanoda', name: '야노다 열대우림',
    conclusion: '짧은 숲길을 골라 두 아이와 열대 식물을 구경합니다.',
    body: '야룽베이에서 차로 약 45~70분을 예상하며 오전에 짧은 순환로만 걷습니다. 돌계단과 현수교가 있어 유모차만 믿고 가지 않으며 폭포 등반은 제외합니다.',
    sourceLabel: '야노다 공식 안내', sourceUrl: 'https://www.yanoda.com/en/enjoy/strategy/807827772234792960',
    mapUrl: maps('Yanoda Rainforest Cultural Tourism Area'),
  },
];
