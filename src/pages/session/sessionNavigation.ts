import { slidesForPresentation, type SessionSlide } from './sessionPlan'

export const SESSION_CHANNEL = 'awana-session-live'

/** 메뉴에서 진행 슬라이드를 열 때 바로 들어가는 진행대 */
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

export type SessionCursor = {
  slideId: string
  page: number
}

export function normalizeSlidePage(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : 1
}

export function pageCountForSlide(
  slide: SessionSlide | null,
  pageCounts: Readonly<Record<string, number>> = {},
): number {
  if (!slide || slide.kind !== 'sermon') return 1
  const count = pageCounts[slide.id]
  return typeof count === 'number' && Number.isInteger(count) && count >= 1 ? count : 1
}

export function clampSlidePage(page: number, totalPages: number): number {
  const safeTotal = Number.isInteger(totalPages) && totalPages >= 1 ? totalPages : 1
  const safePage = normalizeSlidePage(page)
  return Math.min(safeTotal, safePage)
}

export function buildSessionCursorPayload(slideId: string, page: number, clientRevision: number) {
  return {
    slideId,
    page: normalizeSlidePage(page),
    clientRevision,
  }
}

export function resolvePresentation(
  slides: SessionSlide[],
  slideId: string | null,
  page = 1,
  pageCounts: Readonly<Record<string, number>> = {},
) {
  const visible = slidesForPresentation(slides)
  const total = visible.length
  if (total === 0) {
    return {
      index: 0,
      total: 0,
      slide: null as SessionSlide | null,
      page: 1,
      slideTotalPages: 1,
      next: null as SessionSlide | null,
      nextPage: 1,
      nextTotalPages: 1,
      canGoPrev: false,
      canGoNext: false,
    }
  }
  const found = slideId ? visible.findIndex((slide) => slide.id === slideId) : 0
  const index = found >= 0 ? found : 0
  const slide = visible[index] ?? null
  const slideTotalPages = pageCountForSlide(slide, pageCounts)
  const currentPage = clampSlidePage(page, slideTotalPages)
  const hasMorePages = Boolean(slide && currentPage < slideTotalPages)
  const next = hasMorePages ? slide : (visible[index + 1] ?? null)
  const nextPage = hasMorePages ? currentPage + 1 : 1
  const nextTotalPages = pageCountForSlide(next, pageCounts)

  return {
    index,
    total,
    slide,
    page: currentPage,
    slideTotalPages,
    next,
    nextPage,
    nextTotalPages,
    canGoPrev: index > 0 || currentPage > 1,
    canGoNext: index < total - 1 || currentPage < slideTotalPages,
  }
}

export function stepCursor(
  slides: SessionSlide[],
  slideId: string | null,
  page: number,
  delta: number,
  pageCounts: Readonly<Record<string, number>> = {},
): SessionCursor | null {
  const visible = slidesForPresentation(slides)
  const resolved = resolvePresentation(slides, slideId, page, pageCounts)
  if (resolved.total === 0 || !resolved.slide) return null

  let index = resolved.index
  let currentPage = resolved.page

  if (delta > 0) {
    for (let step = 0; step < delta; step++) {
      const totalPages = pageCountForSlide(visible[index] ?? null, pageCounts)
      if (currentPage < totalPages) {
        currentPage += 1
      } else if (index < visible.length - 1) {
        index += 1
        currentPage = 1
      } else {
        break
      }
    }
  } else if (delta < 0) {
    for (let step = 0; step < -delta; step++) {
      if (currentPage > 1) {
        currentPage -= 1
      } else if (index > 0) {
        index -= 1
        currentPage = pageCountForSlide(visible[index] ?? null, pageCounts)
      } else {
        break
      }
    }
  }

  const target = visible[index]
  return target ? { slideId: target.id, page: currentPage } : null
}

export function stepSlide(slides: SessionSlide[], slideId: string | null, delta: number): string | null {
  return stepCursor(slides, slideId, 1, delta)?.slideId ?? null
}

export function edgeCursor(
  slides: SessionSlide[],
  edge: 'start' | 'end',
  pageCounts: Readonly<Record<string, number>> = {},
): SessionCursor | null {
  const visible = slidesForPresentation(slides)
  if (visible.length === 0) return null
  if (edge === 'start') {
    return { slideId: visible[0].id, page: 1 }
  }
  const last = visible[visible.length - 1]
  return { slideId: last.id, page: pageCountForSlide(last, pageCounts) }
}

export function edgeSlide(slides: SessionSlide[], edge: 'start' | 'end'): string | null {
  return edgeCursor(slides, edge)?.slideId ?? null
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
): { type: 'cursor'; slideId: string; page: number; clientRevision: number } | null {
  if (!value || typeof value !== 'object') return null
  const message = value as {
    type?: unknown
    slideId?: unknown
    page?: unknown
    clientRevision?: unknown
  }
  if (message.type !== 'cursor' || typeof message.slideId !== 'string' || message.slideId.length === 0) {
    return null
  }
  const clientRevision = readClientRevision(message)
  if (clientRevision === null) return null
  return {
    type: 'cursor',
    slideId: message.slideId,
    page: normalizeSlidePage(message.page),
    clientRevision,
  }
}

export function readReloadMessage(value: unknown): { type: 'slides-reload'; reloadToken: number } | null {
  if (!value || typeof value !== 'object') return null
  const message = value as { type?: unknown; reloadToken?: unknown }
  if (
    message.type !== 'slides-reload' ||
    typeof message.reloadToken !== 'number' ||
    !Number.isFinite(message.reloadToken) ||
    message.reloadToken <= 0
  ) {
    return null
  }
  return { type: 'slides-reload', reloadToken: message.reloadToken }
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
