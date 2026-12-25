import {
  cloneDefaultSlides,
  createSlide,
  normalizeSessionSlides,
  parseSessionSlides,
  type SessionSlide,
} from './sessionPlan'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function undefinedPaths(value: unknown, path = ''): string[] {
  if (value === undefined) return [path || '(root)']
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => undefinedPaths(item, `${path}[${index}]`))
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) =>
      undefinedPaths(item, path ? `${path}.${key}` : key),
    )
  }
  return []
}

function assertNoUndefined(value: unknown, label: string) {
  const paths = undefinedPaths(value)
  assert(paths.length === 0, `${label}: undefined가 남아 있습니다 (${paths.join(', ')})`)
}

const slidesUrl =
  'https://docs.google.com/presentation/d/1JnBnzbjL-eXVCF1syP8CnvqmoVdje38kE0-qz7KZojs/edit?slide=id.p#slide=id.p'

// 운영 sessionPlans/current에 저장된 모양. entrance와 talents에는 subtitle 키가 없다.
const storedSlides: unknown[] = [
  { id: 'welcome', label: '환영', kind: 'welcome', title: '환영합니다.' },
  { id: 'entrance', label: '기입장', kind: 'title', title: '기 입 장' },
  { id: 'game', label: '게임시간', kind: 'title', title: '게임시간', subtitle: 'Game Time' },
  { id: 'message', label: '말씀', kind: 'sermon', title: '말씀', subtitle: 'Message', slidesUrl: '' },
  { id: 'lesson-1', label: '말씀 · God is good', kind: 'lesson', title: 'God is good', lines: ['God is good'] },
  { id: 'talents', label: '달란트 시상', kind: 'title', title: '달란트 시상' },
  { id: 'closing', label: '폐회', kind: 'closing', title: '폐회', line: '내 친구를 그리스도에게로!' },
]

function withSermonUrl(slides: SessionSlide[], url: string): SessionSlide[] {
  return slides.map((slide) => (slide.kind === 'sermon' ? { ...slide, slidesUrl: url } : slide))
}

function slideById(slides: SessionSlide[], id: string): SessionSlide {
  const slide = slides.find((item) => item.id === id)
  assert(slide, `${id} 슬라이드가 있어야 합니다`)
  return slide
}

// 저장된 진행 순서를 읽으면 부제가 없는 title 슬라이드에 subtitle 키가 생기지 않는다.
{
  const parsed = parseSessionSlides(storedSlides)
  assert(parsed, '저장된 진행 순서를 읽을 수 있어야 합니다')
  assertNoUndefined(parsed, 'parseSessionSlides')
  assert(!('subtitle' in slideById(parsed, 'entrance')), 'entrance에는 subtitle 키가 없어야 합니다')
  assert(!('subtitle' in slideById(parsed, 'talents')), 'talents에는 subtitle 키가 없어야 합니다')
  assert(
    (slideById(parsed, 'game') as { subtitle?: string }).subtitle === 'Game Time',
    '부제가 있는 슬라이드는 부제를 그대로 유지해야 합니다',
  )
}

// 구글 슬라이드 주소를 넣은 뒤 저장 payload를 만들어도 어느 깊이에도 undefined가 없다.
for (const url of ['', slidesUrl]) {
  const parsed = parseSessionSlides(storedSlides)
  assert(parsed, '저장된 진행 순서를 읽을 수 있어야 합니다')
  const payload = normalizeSessionSlides(withSermonUrl(parsed, url))
  assertNoUndefined(payload, `normalizeSessionSlides(slidesUrl=${JSON.stringify(url)})`)
  const sermon = slideById(payload, 'message') as { slidesUrl?: string }
  assert(sermon.slidesUrl === url, '말씀 슬라이드의 구글 슬라이드 주소는 그대로 저장되어야 합니다')

  // localStorage를 거쳐 다시 읽어도 같다.
  const reparsed = parseSessionSlides(JSON.parse(JSON.stringify(payload)))
  assert(reparsed, 'localStorage에 저장한 진행 순서를 다시 읽을 수 있어야 합니다')
  assertNoUndefined(normalizeSessionSlides(reparsed), 'localStorage 왕복')
}

// slidesUrl이나 subtitle이 아예 없는 sermon, 예전 title 형식이던 message도 선택 필드를 undefined로 두지 않는다.
{
  const parsed = parseSessionSlides([
    { id: 'sermon-bare', label: '말씀', kind: 'sermon', title: '말씀' },
    { id: 'message', label: '말씀', kind: 'title', title: '말씀' },
    { id: 'sermon-null', label: '말씀', kind: 'sermon', title: '말씀', subtitle: null, slidesUrl: null },
  ])
  assert(parsed, '선택 필드가 없는 말씀 슬라이드를 읽을 수 있어야 합니다')
  assertNoUndefined(parsed, '선택 필드가 없는 sermon')
  assertNoUndefined(normalizeSessionSlides(parsed), '선택 필드가 없는 sermon 정규화')
}

// 읽기를 거치지 않고 메모리에서 만들어진 슬라이드에 undefined가 있어도 저장 직전에 빠진다.
{
  const dirty = [
    { id: 'entrance', label: '기입장', kind: 'title', title: '기 입 장', subtitle: undefined },
    { id: 'message', label: '말씀', kind: 'sermon', title: '말씀', subtitle: undefined, slidesUrl: undefined },
  ] as unknown as SessionSlide[]
  assert(undefinedPaths(dirty).length === 3, '검사용 입력에는 undefined가 있어야 합니다')
  assertNoUndefined(normalizeSessionSlides(dirty), '메모리에서 만든 undefined 제거')
}

// 기본 진행표와 새로 추가하는 슬라이드에도 undefined가 없다.
{
  assertNoUndefined(cloneDefaultSlides(), '기본 진행표')
  const kinds: SessionSlide['kind'][] = [
    'welcome',
    'title',
    'pledge',
    'prayer',
    'media',
    'sermon',
    'lesson',
    'scores',
    'announcement',
    'closing',
  ]
  assertNoUndefined(kinds.map((kind) => createSlide(kind)), '새로 추가하는 슬라이드')
}

console.log('sessionPlan tests passed')
