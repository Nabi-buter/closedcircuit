// 게임 데이터: 밤(난이도/스크립트), 보고 분류. 새 밤이나 이벤트는 여기만 고치면 된다.
export const SAVE_KEY = 'blindspot.v1';

export const CATEGORIES = [
  { id: 'missing', label: '물체 소실', desc: '있던 물체나 사람이 사라짐' },
  { id: 'moved',   label: '물체 변화', desc: '위치·방향·상태가 바뀜' },
  { id: 'extra',   label: '미확인 물체', desc: '없던 물체가 나타남' },
  { id: 'figure',  label: '미확인 인물', desc: '사람 또는 형체' },
  { id: 'light',   label: '조명 이상', desc: '조명이 꺼지거나 깜박임' },
  { id: 'camera',  label: '영상 장애', desc: '반전·왜곡·시간 오류' },
  { id: 'color',   label: '색 변화', desc: '물체의 색이 달라짐', nm: true }, // 나이트메어 전용
  { id: 'size',    label: '크기 변화', desc: '물체가 커지거나 작아짐', nm: true },
  { id: 'trace',   label: '흔적', desc: '바닥에 발자국·핏자국이 생김', nm: true },
];

const H = (h, m = 0) => h + m / 60;

// duration: 실제 초(00:00~06:00), spawn: 다음 이상 현상까지 [최소,최대]초
// maxActive: 동시에 방치된 이상 현상이 이 수에 닿으면 실패
// integrity: 신호 무결성(%/초). drain 평소 감소, per 이상 현상 하나당 추가 감소, restore 바른 보고 시 회복, wrong 오보 한 번마다 늘어나는 기본 감소 속도(%/초, 그날 밤 내내 쌓인다)
// events: at(시각)에 msg(메시지), sfx(소리), force(이상 현상), flicker(감시실 조명), addCam,
//   ghost(깜짝 등장): flash(지금 화면에 한순간) | thumb(작은 화면에만) | look(그 카메라를 보는 순간) | sub(소리 없이 한 장면) |
//   hand(렌즈를 내려치는 손) | blackout(정전) | self(CAM 00의 '당신'이 돌아본다) | osd(화면 글씨, text)
// figureLimit: 인물이 카메라 앞까지 다가오는 데 걸리는 초(0이면 다가오지 않음)
// watchVanish: 인물을 이만큼(초, [최소,최대]) 계속 지켜보면 사라졌다가 화면 앞에 튀어나온다. scareHit: 그때 깎이는 신호 무결성(%)
export const NIGHTS = [
  {
    n: 1, name: '첫째 밤', date: '11/14', duration: 300, grace: 24, spawn: [21, 32],
    maxActive: 6, figureLimit: 0,
    integrity: { drain: 0.06, per: 0.3, restore: 11, wrong: 0.045 },
    kinds: { missing: 3, moved: 3, extra: 2, light: 1 },
    cams: [0, 1, 2, 3, 4, 5],
    brief: {
      title: '야간 감시 업무 안내 — 1일차',
      lines: [
        '세원빌딩 B동 야간 감시 업무를 시작합니다.',
        '근무 시간은 00:00부터 06:00까지입니다.',
        '모든 카메라를 돌아가며 확인하고, 평소와 다른 점이 보이면 즉시 보고하십시오.',
        '사라진 물건, 옮겨진 물건, 없던 물건, 꺼진 조명. 사소해 보여도 보고하십시오.',
        '신호 무결성은 시간이 지나면 조금씩 떨어지고, 이상 현상을 방치하면 더 빨리 떨어집니다. 바르게 보고하면 회복됩니다.',
        '잘못 보고할 때마다 신호 무결성이 떨어지는 속도가 빨라지고, 그날 밤 내내 되돌아오지 않습니다. 확실할 때만 보고하십시오.',
        '잠깐 비쳤다가 사라지는 것은 보고 대상이 아닙니다. 화면에 남아 있는 것만 보고하십시오.',
        '근무 시작 직후, 각 카메라의 평소 모습을 기억해 두십시오.',
      ],
    },
    events: [
      { at: H(0, 6), msg: ['관리팀', '근무 시작 확인했습니다. 이상한 게 보이면 바로 보고해 주세요.'] },
      { at: H(1, 20), msg: ['관리팀', '지하 주차장 CAM 06 화질은 원래 좀 안 좋습니다.'] },
      { at: H(2, 50), sfx: 'knock' },
      { at: H(3, 0), msg: ['관리팀', '방금 그 소리는 배관입니다. 신경 쓰지 마세요.'] },
      { at: H(3, 35), ghost: 'thumb' },
      { at: H(4, 40), sfx: 'handle' },
      { at: H(4, 10), sfx: 'steps' },
      { at: H(5, 0), msg: ['관리팀', '한 시간 남았습니다. 수고 많으십니다.'] },
    ],
  },
  {
    n: 2, name: '둘째 밤', date: '11/15', duration: 330, grace: 16, spawn: [15, 25],
    maxActive: 6, figureLimit: 70, watchVanish: [1.5, 2.5], scareHit: 30,
    integrity: { drain: 0.07, per: 0.32, restore: 10, wrong: 0.05 },
    kinds: { missing: 3, moved: 3, extra: 2, figure: 2, light: 1, camera: 2 },
    cams: [0, 1, 2, 3, 4, 5],
    brief: {
      title: '야간 감시 업무 안내 — 2일차',
      lines: [
        '어제 근무 수고하셨습니다.',
        '전임 근무자의 인수인계서가 아직 발견되지 않았습니다. 찾으면 관리팀에 알려주십시오.',
        '오늘부터 영상 장애가 보고되고 있습니다. 화면이 뒤집히거나 시간이 멈추면 보고하십시오.',
        '사람의 형체가 보이면 오래 두지 마십시오.',
        '그것은 아무도 보지 않을 때 카메라 쪽으로 다가옵니다.',
        '그렇다고 쳐다보고 있지도 마십시오. 확인했으면 바로 다른 화면으로 넘기십시오.',
      ],
    },
    events: [
      { at: H(0, 10), msg: ['관리팀', '오늘도 잘 부탁드립니다.'] },
      { at: H(1, 0), sfx: 'ring' },
      { at: H(1, 4), msg: ['발신자 불명', '거기 아직 있어요?'] },
      { at: H(1, 45), ghost: 'flash' },
      { at: H(2, 5), ghost: 'sub' },
      { at: H(2, 20), sfx: 'steps' },
      { at: H(2, 50), ghost: 'thumb' },
      { at: H(3, 10), ghost: 'hand' },
      { at: H(3, 25), msg: ['관리팀', '3시 33분에는 CAM 05를 보지 마세요.'] },
      { at: H(3, 33), force: { cam: 4, kind: 'figure' } },
      { at: H(4, 30), msg: ['발신자 불명', '뒤에 아무도 없죠?'] },
      { at: H(4, 30), ghost: 'osd', text: '뒤에 아무도 없죠?' },
      { at: H(4, 31), sfx: 'whisper' },
      { at: H(4, 34), sfx: 'breath' },
      { at: H(5, 15), flicker: 1.5 },
      { at: H(5, 22), ghost: 'blackout' },
      { at: H(5, 24), msg: ['관리팀', '정전은 아닙니다. 건물 전기는 정상입니다.'] },
    ],
  },
  {
    n: 3, name: '마지막 밤', date: '11/16', duration: 360, grace: 14, spawn: [14, 23],
    maxActive: 6, figureLimit: 66, watchVanish: [1.5, 2.5], scareHit: 34,
    integrity: { drain: 0.08, per: 0.34, restore: 10, wrong: 0.055 },
    kinds: { missing: 3, moved: 3, extra: 2, figure: 3, light: 1, camera: 2 },
    cams: [0, 1, 2, 3, 4, 5],
    brief: {
      title: '야간 감시 업무 안내 — 3일차',
      lines: [
        'B동은 다음 주 철거됩니다. 오늘이 마지막 근무입니다.',
        '감시실에는 카메라가 설치되어 있지 않습니다.',
        'CAM 00이라는 화면이 보이더라도, 그런 카메라는 없습니다.',
        '06:00가 되면 교대 근무자가 도착합니다.',
        '끝까지 자리를 지켜 주십시오.',
      ],
    },
    events: [
      { at: H(0, 5), msg: ['관리팀', '마지막 근무입니다. 끝까지 부탁드립니다.'] },
      { at: H(1, 15), ghost: 'thumb' },
      { at: H(1, 30), ghost: 'sub' },
      { at: H(1, 55), ghost: 'hand' },
      { at: H(1, 40), sfx: 'knock' },
      { at: H(2, 0), addCam: 6 },
      { at: H(2, 0), msg: ['시스템', '새 카메라가 연결되었습니다: CAM 00 감시실'] },
      { at: H(2, 2), msg: ['관리팀', '그 카메라는 없습니다. 보지 마세요.'] },
      { at: H(2, 40), ghost: 'self', cam: 6 },
      { at: H(3, 10), flicker: 3 },
      { at: H(3, 40), msg: ['발신자 불명', '당신 의자 뒤에'] },
      { at: H(3, 40), ghost: 'look', cam: 6 },
      { at: H(4, 20), sfx: 'handle' },
      { at: H(4, 52), ghost: 'osd', text: '돌아보지 마' },
      { at: H(4, 0), force: { cam: 6, kind: 'figure' } },
      { at: H(4, 45), sfx: 'steps' },
      { at: H(5, 10), ghost: 'flash' },
      { at: H(5, 25), ghost: 'sub' },
      { at: H(5, 40), ghost: 'blackout' },
      { at: H(5, 30), msg: ['관리팀', '교대 근무자가 출발했습니다.'] },
      { at: H(5, 55), msg: ['관리팀', '근무자님, 지금 감시실에 계신 거 맞으시죠?'] },
    ],
  },
  {
    n: 4, nightmare: true, name: '나이트메어', date: '11/17', duration: 420, grace: 10, spawn: [10, 16],
    maxActive: 7, figureLimit: 56, watchVanish: [1.5, 2.5], scareHit: 34,
    intrude: { first: 55, every: [45, 75], time: 11, hit: 30 }, // 감시실 침입: 문이 열리기 시작하면 11초 안에 CAM 00을 보고 잠가야 한다
    integrity: { drain: 0.08, per: 0.27, restore: 9, wrong: 0.06 },
    kinds: { missing: 3, moved: 3, extra: 2, color: 3, size: 2, trace: 2, figure: 3, light: 1, camera: 2 },
    cams: [0, 1, 2, 3, 4, 5, 7, 8, 9, 6], // 감시실(CAM 00)은 맨 아래
    brief: {
      title: '야간 감시 업무 안내 — 철거 하루 전',
      lines: [
        'B동 철거가 하루 미뤄졌습니다. 오늘 밤도 근무를 부탁드립니다.',
        '카메라 세 대(화장실·탕비실·기계실)가 추가로 연결되었습니다. 감시실 CAM 00도 처음부터 켜져 있습니다.',
        '모든 카메라는 이제 방향을 돌릴 수 있습니다. 화면에 보이는 곳이 전부가 아닙니다.',
        '물건의 색이나 크기가 바뀌는 일이 있습니다. 바닥에 없던 발자국이 생기기도 합니다. 모두 보고하십시오.',
        '그것은 화면 밖에서도 다가옵니다. 카메라를 돌려 외면하는 것도 보지 않는 것입니다.',
        '감시실 문손잡이가 돌아가는 소리가 들리면 CAM 00을 보고 즉시 문을 잠그십시오(L). 문은 감시실 화면을 보고 있을 때만 잠깁니다. 이것은 보고 대상이 아닙니다.',
        '어젯밤 근무자는 아직 연락이 되지 않습니다.',
      ],
    },
    events: [
      { at: H(0, 5), msg: ['관리팀', '어제는… 수고하셨습니다. 오늘도 부탁드립니다.'] },
      { at: H(0, 40), ghost: 'thumb' },
      { at: H(1, 0), sfx: 'knock' },
      { at: H(1, 20), ghost: 'hand' },
      { at: H(1, 40), msg: ['발신자 불명', '화장실 첫째 칸은 열지 마세요.'] },
      { at: H(1, 42), force: { cam: 7, kind: 'extra', target: 'feet' } },
      { at: H(2, 10), ghost: 'sub' },
      { at: H(2, 30), ghost: 'self', cam: 6 },
      { at: H(2, 50), sfx: 'steps' },
      { at: H(3, 0), flicker: 2.5 },
      { at: H(3, 20), ghost: 'osd', text: '왜 돌려 봐?' },
      { at: H(3, 30), ghost: 'flash' },
      { at: H(3, 50), msg: ['관리팀', '기계실 보일러가 꺼졌다는 신고가 있었습니다. 확인 바랍니다.'] },
      { at: H(4, 10), ghost: 'hand' },
      { at: H(4, 20), force: { cam: 9, kind: 'figure' } },
      { at: H(4, 40), msg: ['발신자 불명', '뒤도 돌려 볼 수 있으면 좋을 텐데'] },
      { at: H(4, 41), sfx: 'breath' },
      { at: H(5, 0), ghost: 'thumb' },
      { at: H(5, 20), ghost: 'blackout' },
      { at: H(5, 35), ghost: 'look', cam: 6 },
      { at: H(5, 50), msg: ['관리팀', '조금만 더 버텨 주세요.'] },
    ],
  },
];

// 하드: 나이트메어와 같은 규칙(카메라 10대·방향 돌리기·9가지 보고·감시실 침입)이지만,
// 이상 현상이 덜 자주·덜 미묘하게 나오고 신호 무결성이 천천히 떨어진다. 마지막 밤과 나이트메어 사이의 난이도
{
  const NM = NIGHTS[3];
  NIGHTS.push({
    ...NM, n: 5, hard: true, name: '하드', duration: 400, grace: 16, spawn: [14, 21],
    maxActive: 7, figureLimit: 68, watchVanish: [2, 3], scareHit: 28, sizeK: [1.55, 0.55], // 크기 변화도 더 뚜렷하게
    intrude: { first: 75, every: [65, 100], time: 15, hit: 22 },
    integrity: { drain: 0.07, per: 0.29, restore: 11, wrong: 0.045 },
    // 눈에 잘 띄는 변화(사라짐·옮겨짐·없던 물건·형체) 위주. 색·크기·발자국은 드물게
    kinds: { missing: 4, moved: 3, extra: 3, color: 1.5, size: 1, trace: 1, figure: 2, light: 1, camera: 1.5 },
    brief: { title: '야간 감시 업무 안내 — 철거 하루 전 (하드)', lines: NM.brief.lines },
    events: NM.events.filter((e) => e.ghost !== 'sub' && !(e.ghost === 'hand' && e.at > 4)).map((e) => ({ ...e })),
  });
}

export const NM_ENDING = [
  '06:00.',
  '철거 업체의 트럭이 정문 앞에 섰다.',
  '모니터를 끄기 전에, 마지막으로 CAM 00을 끝까지 돌려 보았다.',
  '의자 뒤에는 아무도 없었다. 의자에도.',
  '그런데 화면 구석의 녹화 표시는 아직 깜빡이고 있다. 누군가 이 화면을 보고 있다.',
];

export const ENDING = [
  '06:00.',
  '교대 근무자는 도착하지 않았다.',
  '책상 서랍에서 인수인계서를 찾았다. 마지막 장의 근무자 서명란은 비어 있었다.',
  '아니, 비어 있지 않았다. 내 글씨였다.',
  'CAM 00 화면 속 의자에는 아직 누군가 앉아 있다.',
];

export const FAIL_TEXT = {
  overload: ['감시 체계 붕괴', '놓친 것들이 건물 안에 너무 많이 쌓였다. 화면이 하나씩 꺼지고 감시실 화면만 남았다. 의자에 앉은 내 뒷모습이 보였다. 불이 한 번 깜빡였다.'],
  integrity: ['신호 소실', '화면이 잡음에 묻혀 하나씩 꺼졌다. 마지막까지 켜져 있던 건 있지도 않은 CAM 00이었다. 거기엔 나 혼자 앉아 있었다. 불이 깜빡이기 전까지는.'],
  figure: ['근무자 응답 없음', '너무 오래 내버려 두었다. 그것은 렌즈 바로 앞까지 와 있었다. 녹화는 거기서 끊겼고, 이어진 마지막 장면은 감시실이었다.'],
};
