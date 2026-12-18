import { slidesForPresentation, type SessionSlide } from './sessionPlan'

export const SESSION_CHANNEL = 'awana-session-live'

/** 메뉴와 대시보드에서 진행 슬라이드를 열 때 바로 들어가는 진행대 */
export const SESSION_PRESENT_PATH = '/session/present'

/** 한 화면, 진행대, 관객 화면처럼 진행 슬라이드에 속한 주소인지 */
export function isSessionFeaturePath(pathname: string): boolean {
  return pathname === '/session' || pathname.startsWith('/session/')
}

/** 글자 수정은 이 간격으로 모아서 서버에 올린다. */
export const TEXT_SAVE_DELAY_MS = 400

/** 기기마다 0부터 세면 예전 번호가 새 번호를 덮는다. 시각을 쓰되, 이미 본 번호보다 커야 한다. */
export function nextClientRevision(seen: number, now = Date.now()): number {
  return now > seen ? now : seen + 1
}

export type SlideKeyAction = 'next' | 'prev' | 'start' | 'end'

export function slideKeyAction(key: string): SlideKeyAction | null {
  if (key === 'ArrowRight' || key === 'ArrowDown' || key === 'PageDown' || key === ' ') return 'next'
  if (key === 'ArrowLeft' || key === 'ArrowUp' || key === 'PageUp') return 'prev'
  if (key === 'Home') return 'start'
  if (key === 'End') return 'end'
  return null
}

export function resolvePresentation(slides: SessionSlide[], slideId: string | null) {
  const visible = slidesForPresentation(slides)
  const total = visible.length
  if (total === 0) {
    return { index: 0, total: 0, slide: null as SessionSlide | null, next: null as SessionSlide | null }
  }
  const found = slideId ? visible.findIndex((slide) => slide.id === slideId) : 0
  const index = found >= 0 ? found : 0
  return {
    index,
    total,
    slide: visible[index] ?? null,
    next: visible[index + 1] ?? null,
  }
}

export function stepSlide(slides: SessionSlide[], slideId: string | null, delta: number): string | null {
  const { index, total, slide } = resolvePresentation(slides, slideId)
  if (total === 0 || !slide) return null
  const nextIndex = Math.min(total - 1, Math.max(0, index + delta))
  return slidesForPresentation(slides)[nextIndex]?.id ?? null
}

export function edgeSlide(slides: SessionSlide[], edge: 'start' | 'end'): string | null {
  const visible = slidesForPresentation(slides)
  if (visible.length === 0) return null
  return edge === 'start' ? visible[0].id : visible[visible.length - 1].id
}

export function moveSlide(slides: SessionSlide[], id: string, direction: -1 | 1): SessionSlide[] {
  const index = slides.findIndex((slide) => slide.id === id)
  const target = index + direction
  if (index < 0 || target < 0 || target >= slides.length) return slides
  const copy = slides.slice()
  const [item] = copy.splice(index, 1)
  copy.splice(target, 0, item)
  return copy
}

export function insertSlide(slides: SessionSlide[], afterId: string | null, slide: SessionSlide): SessionSlide[] {
  const index = afterId ? slides.findIndex((item) => item.id === afterId) : -1
  const copy = slides.slice()
  copy.splice(index < 0 ? copy.length : index + 1, 0, slide)
  return copy
}

export function removeSlide(slides: SessionSlide[], id: string): SessionSlide[] {
  return slides.filter((slide) => slide.id !== id)
}

/** 지금 보고 있는 순서를 빼면 다음 순서, 없으면 이전 순서로 넘어간다. */
export function cursorAfterRemove(
  slides: SessionSlide[],
  removedId: string,
  currentId: string | null,
): string | null {
  if (currentId !== removedId) return currentId
  const visible = slidesForPresentation(slides)
  const index = visible.findIndex((slide) => slide.id === removedId)
  const remaining = slidesForPresentation(removeSlide(slides, removedId))
  if (remaining.length === 0) return null
  const next = index >= 0 ? visible[index + 1] : undefined
  if (next && remaining.some((slide) => slide.id === next.id)) return next.id
  const previous = index > 0 ? visible[index - 1] : undefined
  if (previous && remaining.some((slide) => slide.id === previous.id)) return previous.id
  return remaining[Math.min(Math.max(index, 0), remaining.length - 1)]?.id ?? null
}

export function readClientRevision(data: unknown): number | null {
  if (!data || typeof data !== 'object') return null
  const value = (data as { clientRevision?: unknown }).clientRevision
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** 더 예전 알림은 무시한다. 번호가 없는 예전 문서는 아직 아무것도 받기 전에만 받는다. */
export function shouldApplyRemoteRevision(seen: number, incoming: number | null): boolean {
  if (incoming === null) return seen === 0
  return incoming >= seen
}

export function readPlanMessage(
  value: unknown,
): { type: 'plan'; slides: unknown[]; clientRevision: number } | null {
  if (!value || typeof value !== 'object') return null
  const message = value as { type?: unknown; slides?: unknown; clientRevision?: unknown }
  if (message.type !== 'plan' || !Array.isArray(message.slides)) return null
  const clientRevision = readClientRevision(message)
  if (clientRevision === null) return null
  return { type: 'plan', slides: message.slides, clientRevision }
}

export function readCursorMessage(
  value: unknown,
): { type: 'cursor'; slideId: string; clientRevision: number } | null {
  if (!value || typeof value !== 'object') return null
  const message = value as { type?: unknown; slideId?: unknown; clientRevision?: unknown }
  if (message.type !== 'cursor' || typeof message.slideId !== 'string' || message.slideId.length === 0) {
    return null
  }
  const clientRevision = readClientRevision(message)
  if (clientRevision === null) return null
  return { type: 'cursor', slideId: message.slideId, clientRevision }
}

export type PlacementScreen = {
  availLeft: number
  availTop: number
  availWidth: number
  availHeight: number
  current: boolean
}

export function otherScreen(screens: readonly PlacementScreen[]): PlacementScreen | null {
  return screens.find((screen) => !screen.current) ?? null
}

export function audienceHrefFrom(origin: string, baseUrl: string): string {
  const normalized = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  return new URL(`${normalized}session/show`, origin).href
}
