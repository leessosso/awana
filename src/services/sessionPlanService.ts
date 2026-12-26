import { doc, onSnapshot, runTransaction, Timestamp } from 'firebase/firestore'
import { db, isFirebaseConfigured } from '../config/firebase'
import {
  buildSessionCursorPayload,
  normalizeSlidePage,
  readClientRevision,
  type SessionCursor,
} from '../pages/session/sessionNavigation'
import {
  cloneDefaultSlides,
  normalizeSessionSlides,
  parseSessionSlides,
  type SessionSlide,
} from '../pages/session/sessionPlan'

const LOCAL_KEY = 'awana-session-plan:v1'
const CURSOR_KEY = 'awana-session-cursor:v1'

function readLocal(): SessionSlide[] | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    return raw ? parseSessionSlides(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

function writeLocal(slides: SessionSlide[]) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(slides))
  } catch {
    // 사생활 보호 모드처럼 저장이 막혀도 화면의 편집은 유지한다.
  }
}

export function loadSessionPlan(): SessionSlide[] {
  return readLocal() ?? cloneDefaultSlides()
}

export function subscribeSessionPlan(
  onSlides: (slides: SessionSlide[], clientRevision: number | null) => void,
) {
  const cached = readLocal()
  onSlides(cached ?? cloneDefaultSlides(), null)

  if (!isFirebaseConfigured() || !db) return () => {}

  return onSnapshot(
    doc(db, 'sessionPlans', 'current'),
    (snapshot) => {
      if (!snapshot.exists()) return
      const data = snapshot.data()
      const slides = parseSessionSlides(data.slides)
      if (!slides) return
      writeLocal(slides)
      onSlides(slides, readClientRevision(data))
    },
    () => {
      onSlides(readLocal() ?? cloneDefaultSlides(), null)
    },
  )
}

export async function saveSessionPlan(slides: SessionSlide[], clientRevision: number) {
  writeLocal(slides)
  if (!isFirebaseConfigured() || !db) return 'local' as const

  const ref = doc(db, 'sessionPlans', 'current')
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref)
    const current = snapshot.exists() ? (readClientRevision(snapshot.data()) ?? 0) : 0
    if (current > clientRevision) return
    // 어느 경로로 들어온 슬라이드든 값이 undefined인 필드가 있으면 저장 전체가 거부되므로 쓰기 직전에 한 번 더 뺀다.
    transaction.set(ref, {
      slides: normalizeSessionSlides(slides),
      clientRevision,
      updatedAt: Timestamp.now(),
    })
  })
  return 'shared' as const
}

export function readStoredCursor(): SessionCursor | null {
  try {
    const value = localStorage.getItem(CURSOR_KEY)
    if (!value || value.length === 0) return null
    if (value.startsWith('{')) {
      const parsed = JSON.parse(value) as { slideId?: unknown; page?: unknown }
      if (typeof parsed.slideId === 'string' && parsed.slideId.length > 0) {
        return { slideId: parsed.slideId, page: normalizeSlidePage(parsed.page) }
      }
      return null
    }
    return { slideId: value, page: 1 }
  } catch {
    return null
  }
}

function writeStoredCursor(slideId: string, page: number) {
  try {
    localStorage.setItem(CURSOR_KEY, JSON.stringify({ slideId, page: normalizeSlidePage(page) }))
  } catch {
    // 저장이 막혀도 화면의 위치는 유지한다.
  }
}

export function subscribeSessionCursor(
  onCursor: (cursor: SessionCursor | null, clientRevision: number | null) => void,
) {
  onCursor(readStoredCursor(), null)

  if (!isFirebaseConfigured() || !db) return () => {}

  return onSnapshot(
    doc(db, 'sessionPlans', 'current-live'),
    (snapshot) => {
      if (!snapshot.exists()) return
      const data = snapshot.data()
      const slideId = typeof data.slideId === 'string' && data.slideId.length > 0 ? data.slideId : null
      if (!slideId) return
      const page = normalizeSlidePage(data.page)
      writeStoredCursor(slideId, page)
      onCursor({ slideId, page }, readClientRevision(data))
    },
    () => {
      onCursor(readStoredCursor(), null)
    },
  )
}

export async function saveSessionCursor(slideId: string, page: number, clientRevision: number) {
  const safePage = normalizeSlidePage(page)
  writeStoredCursor(slideId, safePage)
  if (!isFirebaseConfigured() || !db) return 'local' as const

  const ref = doc(db, 'sessionPlans', 'current-live')
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref)
    const current = snapshot.exists() ? (readClientRevision(snapshot.data()) ?? 0) : 0
    if (current > clientRevision) return
    transaction.set(ref, {
      ...buildSessionCursorPayload(slideId, safePage, clientRevision),
      updatedAt: Timestamp.now(),
    })
  })
  return 'shared' as const
}
