import { doc, getDoc, onSnapshot, setDoc, Timestamp } from 'firebase/firestore'
import { db, isFirebaseConfigured } from '../config/firebase'
import {
  cloneDefaultSlides,
  parseSessionSlides,
  type SessionSlide,
} from '../pages/session/sessionPlan'

const LOCAL_KEY = 'awana-session-plan:v1'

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

export async function fetchSessionPlan(): Promise<SessionSlide[]> {
  if (isFirebaseConfigured() && db) {
    try {
      const snapshot = await getDoc(doc(db, 'sessionPlans', 'current'))
      const slides = snapshot.exists() ? parseSessionSlides(snapshot.data().slides) : null
      if (slides) {
        writeLocal(slides)
        return slides
      }
    } catch {
      // 규칙이 아직 없으면 이 브라우저에 저장된 순서를 쓴다.
    }
  }
  return loadSessionPlan()
}

export function subscribeSessionPlan(onSlides: (slides: SessionSlide[]) => void) {
  const cached = readLocal()
  onSlides(cached ?? cloneDefaultSlides())

  if (!isFirebaseConfigured() || !db) return () => {}

  return onSnapshot(
    doc(db, 'sessionPlans', 'current'),
    (snapshot) => {
      const slides = snapshot.exists() ? parseSessionSlides(snapshot.data().slides) : null
      if (!slides) return
      writeLocal(slides)
      onSlides(slides)
    },
    () => {
      onSlides(readLocal() ?? cloneDefaultSlides())
    },
  )
}

export async function saveSessionPlan(slides: SessionSlide[]) {
  writeLocal(slides)
  if (!isFirebaseConfigured() || !db) return 'local' as const

  await setDoc(doc(db, 'sessionPlans', 'current'), {
    slides,
    updatedAt: Timestamp.now(),
  })
  return 'shared' as const
}
