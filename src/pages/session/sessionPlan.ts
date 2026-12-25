export type SessionSlide =
  | { id: string; label: string; kind: 'welcome'; title: string }
  | { id: string; label: string; kind: 'title'; title: string; subtitle?: string }
  | { id: string; label: string; kind: 'pledge'; title: string; lines: string[] }
  | { id: string; label: string; kind: 'prayer'; leader: string }
  | {
      id: string
      label: string
      kind: 'media'
      title: string
      provider: 'youtube' | 'drive'
      sourceId: string
    }
  | { id: string; label: string; kind: 'sermon'; title: string; subtitle?: string; slidesUrl?: string }
  | { id: string; label: string; kind: 'lesson'; title: string; lines: string[] }
  | { id: string; label: string; kind: 'scores'; program: 'sparks' | 'tnt'; title: string }
  | { id: string; label: string; kind: 'announcement'; lines: string[] }
  | { id: string; label: string; kind: 'closing'; title: string; line: string }

/**
 * 처음 열었을 때의 진행표입니다. 웹에서 고친 순서는 이 목록을 덮어씁니다.
 */
const thisWeek = {
  prayerLeader: '이윤서 선생님',
  announcements: ['핸드북 암송은 집에서, 확인은 선생님께 가져오세요.'],
}

export const defaultSessionSlides: SessionSlide[] = [
  { id: 'welcome', label: '환영', kind: 'welcome', title: '환영합니다.' },
  { id: 'entrance', label: '기입장', kind: 'title', title: '기 입 장' },
  {
    id: 'flag-pledge',
    label: '국기 다짐',
    kind: 'pledge',
    title: '국기에 대한 다짐',
    lines: [
      '나는 자랑스런 태극기 앞에',
      '자유롭고 정의로운 대한민국의',
      '무궁한 영광을 위하여',
      '충성을 다할 것을',
      '굳게 다짐합니다.',
    ],
  },
  {
    id: 'awana-pledge',
    label: '어와나 다짐',
    kind: 'pledge',
    title: 'Awana의 다짐',
    lines: [
      '나는 예수 그리스도의 복음으로',
      '어린이와 청소년들을 인도하며',
      '예수 그리스도를 섬기도록',
      '훈련시키는',
      'AWANA 클럽에 성실할 것을',
      '굳게 다짐합니다.',
    ],
  },
  {
    id: 'verse',
    label: '주제성구',
    kind: 'pledge',
    title: '주제성구 암송',
    lines: [
      '디모데후서 2:15',
      '너는 진리의 말씀을 옳게 분별하며',
      '부끄러울 것이 없는 일꾼으로 인정된 자로',
      '자신을 하나님 앞에 드리기를 힘쓰라',
    ],
  },
  {
    id: 'awana-prayer',
    label: '어와나 기도',
    kind: 'pledge',
    title: 'Awana의 기도',
    lines: [
      '우리는',
      '세상의 모든 어린이와 청소년들이',
      '예수 그리스도를 알고 사랑하고',
      '섬기게 되기를 소망합니다.',
      '아멘',
    ],
  },
  {
    id: 'flag-raise',
    label: '기 게양',
    kind: 'media',
    title: '기 게양',
    provider: 'drive',
    sourceId: '1ZcO_VEgrZGyHifFkIONLMa0LeBTCndO-',
  },
  {
    id: 'theme-song',
    label: '주제송',
    kind: 'media',
    title: '어와나 주제송',
    provider: 'drive',
    sourceId: '1JSgGZcUOAremgI9TAY45cP9CAEDvye_d',
  },
  { id: 'prayer', label: '기도', kind: 'prayer', leader: thisWeek.prayerLeader },
  { id: 'game', label: '게임시간', kind: 'title', title: '게임시간', subtitle: 'Game Time' },
  {
    id: 'handbook',
    label: '핸드북',
    kind: 'title',
    title: '핸드북시간',
    subtitle: '암송은 집에서, 확인은 선생님께',
  },
  { id: 'large-group', label: '대그룹', kind: 'title', title: '대그룹 시간', subtitle: 'Large Group Time' },
  { id: 'praise', label: '찬양', kind: 'title', title: '찬양시간', subtitle: 'Praise' },
  {
    id: 'song-world-shakes',
    label: '찬양 · As The World Shakes',
    kind: 'media',
    title: 'As The World Shakes',
    provider: 'youtube',
    sourceId: 'dcAG4PbNXaA',
  },
  {
    id: 'song-your-love',
    label: '찬양 · Your Love For Me',
    kind: 'media',
    title: 'Your Love For Me',
    provider: 'youtube',
    sourceId: 's0qPzImc_kw',
  },
  { id: 'message', label: '말씀', kind: 'sermon', title: '말씀', subtitle: 'Message', slidesUrl: '' },
  {
    id: 'lesson-1',
    label: '말씀 · God is good',
    kind: 'lesson',
    title: 'God is good, all the time!',
    lines: ['God is good, all the time…', '…and all the time, God is good!'],
  },
  {
    id: 'lesson-2',
    label: '말씀 · 시편 23:1',
    kind: 'lesson',
    title: 'The Lord is my shepherd; I shall not want.',
    lines: ['Psalm 23:1'],
  },
  {
    id: 'lesson-3',
    label: '말씀 · 목자와 양',
    kind: 'lesson',
    title: 'Who is the shepherd and who is the sheep?',
    lines: ['God is our Shepherd.', 'We are His sheep.'],
  },
  {
    id: 'lesson-4',
    label: '말씀 · 참된 지혜',
    kind: 'lesson',
    title: 'True wisdom is Jesus Christ',
    lines: [
      'Jesus died for our sins.',
      'We are completely forgiven!',
      'We have fellowship with God forever.',
    ],
  },
  {
    id: 'lesson-5',
    label: '말씀 · 목자의 돌봄',
    kind: 'lesson',
    title: 'The Shepherd comes to the rescue!',
    lines: ['He leads them to grass.', 'He leads them to water.', 'He protects them from predators.'],
  },
  {
    id: 'lesson-6',
    label: '말씀 · 부족함이 없다',
    kind: 'lesson',
    title: 'In the LORD, everything is okay!',
    lines: ['The LORD is our shepherd.', 'We shall not want.', 'We have all that we need.'],
  },
  {
    id: 'lesson-7',
    label: '말씀 · 함께 기도',
    kind: 'lesson',
    title: "Let's pray together.",
    lines: [
      'Dear God, you are our shepherd, so we shall not want.',
      'Would you be with us, lead us, and protect us.',
      'We trust in you. In Jesus’ name we pray. Amen.',
    ],
  },
  { id: 'award', label: '시상식', kind: 'title', title: '시상식', subtitle: 'Award Time' },
  { id: 'scores-sparks', label: '스팍스 점수', kind: 'scores', program: 'sparks', title: '스팍스 점수' },
  { id: 'scores-tnt', label: '티엔티 점수', kind: 'scores', program: 'tnt', title: '티엔티 점수' },
  { id: 'talents', label: '달란트 시상', kind: 'title', title: '달란트 시상' },
  { id: 'announcement', label: '광고', kind: 'announcement', lines: thisWeek.announcements },
  { id: 'closing', label: '폐회', kind: 'closing', title: '폐회', line: '내 친구를 그리스도에게로!' },
  {
    id: 'theme-song-end',
    label: '주제송',
    kind: 'media',
    title: '어와나 주제송',
    provider: 'drive',
    sourceId: '1JSgGZcUOAremgI9TAY45cP9CAEDvye_d',
  },
  {
    id: 'song-when-i-look',
    label: '찬양 · When I Look',
    kind: 'media',
    title: 'When I Look',
    provider: 'youtube',
    sourceId: 'oMmm90jQJnM',
  },
  {
    id: 'song-every-move',
    label: '찬양 · Every Move I Make',
    kind: 'media',
    title: 'Every Move I Make',
    provider: 'youtube',
    sourceId: 'ryhH0Nu6A8A',
  },
  {
    id: 'song-happy-day',
    label: '찬양 · Happy Day',
    kind: 'media',
    title: 'Happy Day',
    provider: 'youtube',
    sourceId: 'MyeOIjUTSKo',
  },
  {
    id: 'song-one-way',
    label: '찬양 · One Way',
    kind: 'media',
    title: 'One Way',
    provider: 'youtube',
    sourceId: 'G689PlEXiXk',
  },
  {
    id: 'song-deep-down',
    label: '찬양 · Deep Down',
    kind: 'media',
    title: 'Deep Down',
    provider: 'youtube',
    sourceId: 'sSpWHQojlGE',
  },
  {
    id: 'song-victory',
    label: '찬양 · Victory',
    kind: 'media',
    title: 'Victory',
    provider: 'youtube',
    sourceId: 'IBMFAFsFZPs',
  },
]

export const addableKinds: SessionSlide['kind'][] = [
  'sermon',
  'lesson',
  'media',
  'title',
  'prayer',
  'announcement',
  'pledge',
  'scores',
  'closing',
]

export const slideKindLabels: Record<SessionSlide['kind'], string> = {
  welcome: '환영',
  title: '제목',
  pledge: '본문',
  prayer: '기도',
  media: '영상',
  sermon: '말씀 슬라이드',
  lesson: '말씀 문장',
  scores: '점수',
  announcement: '광고',
  closing: '폐회',
}

export function cloneDefaultSlides(): SessionSlide[] {
  return structuredClone(defaultSessionSlides)
}

function newSlideId() {
  return crypto.randomUUID()
}

export function createSlide(kind: SessionSlide['kind']): SessionSlide {
  const id = newSlideId()
  switch (kind) {
    case 'welcome':
      return { id, label: '환영', kind, title: '환영합니다.' }
    case 'title':
      return { id, label: '제목', kind, title: '제목', subtitle: '' }
    case 'pledge':
      return { id, label: '본문', kind, title: '제목', lines: [''] }
    case 'prayer':
      return { id, label: '기도', kind, leader: '' }
    case 'media':
      return { id, label: '찬양', kind, title: '찬양', provider: 'youtube', sourceId: '' }
    case 'sermon':
      return { id, label: '말씀', kind, title: '말씀', subtitle: 'Message', slidesUrl: '' }
    case 'lesson':
      return { id, label: '말씀 문장', kind, title: '이번 주 말씀', lines: [''] }
    case 'scores':
      return { id, label: '점수', kind, program: 'sparks', title: '점수' }
    case 'announcement':
      return { id, label: '광고', kind, lines: [''] }
    case 'closing':
      return { id, label: '폐회', kind, title: '폐회', line: '' }
  }
}

export type GoogleSlidesRef = { mode: 'file' | 'published'; id: string }

export function googleSlidesFromInput(raw: string): GoogleSlidesRef | null {
  const value = raw.trim()
  if (!value) return null
  const published = value.match(/\/presentation\/(?:u\/\d+\/)?d\/e\/([^/?#]+)/)
  if (published?.[1]) return { mode: 'published', id: published[1] }
  const file = value.match(/\/presentation\/(?:u\/\d+\/)?d\/([^/?#]+)/)
  if (file?.[1] && file[1] !== 'e') return { mode: 'file', id: file[1] }
  if (/^[\w-]{15,}$/.test(value)) return { mode: 'file', id: value }
  return null
}

export function googleSlidesEmbedSrc(ref: GoogleSlidesRef) {
  const path =
    ref.mode === 'published'
      ? `https://docs.google.com/presentation/d/e/${ref.id}/embed`
      : `https://docs.google.com/presentation/d/${ref.id}/embed`
  return `${path}?start=false&loop=false&delayms=3000&rm=minimal`
}

export const praiseSongs = [
  { title: 'As The World Shakes', sourceId: 'dcAG4PbNXaA' },
  { title: 'Your Love For Me', sourceId: 's0qPzImc_kw' },
  { title: 'When I Look', sourceId: 'oMmm90jQJnM' },
  { title: 'Every Move I Make', sourceId: 'ryhH0Nu6A8A' },
  { title: 'Happy Day', sourceId: 'MyeOIjUTSKo' },
  { title: 'One Way', sourceId: 'G689PlEXiXk' },
  { title: 'Deep Down', sourceId: 'sSpWHQojlGE' },
  { title: 'Victory', sourceId: 'IBMFAFsFZPs' },
] as const

export function mediaSourceFromInput(provider: 'youtube' | 'drive', raw: string) {
  const value = raw.trim()
  if (!value) return ''
  if (provider === 'youtube') {
    const match = value.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/)
    return match?.[1] ?? value
  }
  const drive = value.match(/\/file\/d\/([\w-]+)/)
  return drive?.[1] ?? value
}

/**
 * 선택 필드(subtitle, slidesUrl)는 값이 없을 때 키 자체를 두지 않는다.
 * 키가 있고 값이 undefined이면 Firestore가 저장을 거부하므로,
 * 저장된 진행 순서를 서버에 다시 쓰지 못하게 된다.
 */
function withoutUndefinedFields<T extends SessionSlide>(slide: T): T {
  return Object.fromEntries(
    Object.entries(slide).filter(([, value]) => value !== undefined),
  ) as T
}

/** 저장할 때만 주소에서 영상 아이디를 뽑고, 값이 없는 선택 필드는 뺀다. 입력 중에는 원문을 유지한다. */
export function normalizeSessionSlides(slides: SessionSlide[]): SessionSlide[] {
  return slides.map((slide) =>
    withoutUndefinedFields(
      slide.kind === 'media'
        ? { ...slide, sourceId: mediaSourceFromInput(slide.provider, slide.sourceId) }
        : slide,
    ),
  )
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function parseSessionSlide(value: unknown): SessionSlide | null {
  if (!value || typeof value !== 'object') return null
  const slide = value as Partial<SessionSlide>
  if (typeof slide.id !== 'string' || typeof slide.label !== 'string' || typeof slide.kind !== 'string') {
    return null
  }

  switch (slide.kind) {
    case 'welcome':
      return typeof slide.title === 'string' ? { id: slide.id, label: slide.label, kind: 'welcome', title: slide.title } : null
    case 'title':
      if (slide.id === 'message' && typeof slide.title === 'string') {
        const rawUrl = (value as { slidesUrl?: unknown }).slidesUrl
        return {
          id: slide.id,
          label: slide.label,
          kind: 'sermon',
          title: slide.title,
          ...(typeof slide.subtitle === 'string' ? { subtitle: slide.subtitle } : {}),
          slidesUrl: typeof rawUrl === 'string' ? rawUrl : '',
        }
      }
      return typeof slide.title === 'string'
        ? {
            id: slide.id,
            label: slide.label,
            kind: 'title',
            title: slide.title,
            ...(typeof slide.subtitle === 'string' ? { subtitle: slide.subtitle } : {}),
          }
        : null
    case 'pledge':
      return typeof slide.title === 'string' && isStringArray(slide.lines)
        ? { id: slide.id, label: slide.label, kind: 'pledge', title: slide.title, lines: slide.lines }
        : null
    case 'prayer':
      return typeof slide.leader === 'string'
        ? { id: slide.id, label: slide.label, kind: 'prayer', leader: slide.leader }
        : null
    case 'media':
      return typeof slide.title === 'string' &&
        (slide.provider === 'youtube' || slide.provider === 'drive') &&
        typeof slide.sourceId === 'string'
        ? {
            id: slide.id,
            label: slide.label,
            kind: 'media',
            title: slide.title,
            provider: slide.provider,
            sourceId: slide.sourceId,
          }
        : null
    case 'sermon':
      return typeof slide.title === 'string'
        ? {
            id: slide.id,
            label: slide.label,
            kind: 'sermon',
            title: slide.title,
            ...(typeof slide.subtitle === 'string' ? { subtitle: slide.subtitle } : {}),
            ...(typeof slide.slidesUrl === 'string' ? { slidesUrl: slide.slidesUrl } : {}),
          }
        : null
    case 'lesson':
      return typeof slide.title === 'string' && isStringArray(slide.lines)
        ? { id: slide.id, label: slide.label, kind: 'lesson', title: slide.title, lines: slide.lines }
        : null
    case 'scores':
      return (slide.program === 'sparks' || slide.program === 'tnt') && typeof slide.title === 'string'
        ? { id: slide.id, label: slide.label, kind: 'scores', program: slide.program, title: slide.title }
        : null
    case 'announcement':
      return isStringArray(slide.lines)
        ? { id: slide.id, label: slide.label, kind: 'announcement', lines: slide.lines }
        : null
    case 'closing':
      return typeof slide.title === 'string' && typeof slide.line === 'string'
        ? { id: slide.id, label: slide.label, kind: 'closing', title: slide.title, line: slide.line }
        : null
    default:
      return null
  }
}

export function slidesForPresentation(slides: SessionSlide[]) {
  const hasDeck = slides.some(
    (slide) => slide.kind === 'sermon' && Boolean(googleSlidesFromInput(slide.slidesUrl ?? '')),
  )
  if (!hasDeck) return slides
  return slides.filter((slide) => slide.kind !== 'lesson')
}

export function parseSessionSlides(value: unknown): SessionSlide[] | null {
  if (!Array.isArray(value)) return null
  const slides = value.flatMap((item) => {
    const slide = parseSessionSlide(item)
    return slide ? [slide] : []
  })
  return slides.length > 0 ? slides : null
}
