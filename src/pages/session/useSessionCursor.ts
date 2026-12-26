import { useCallback, useEffect, useRef, useState } from 'react'
import { notifyError } from '../../lib/notify'
import {
  readStoredCursor,
  saveSessionCursor,
  subscribeSessionCursor,
} from '../../services/sessionPlanService'
import {
  SESSION_CHANNEL,
  edgeCursor,
  nextClientRevision,
  normalizeSlidePage,
  readCursorMessage,
  shouldApplyRemoteRevision,
  stepCursor,
  type SessionCursor,
} from './sessionNavigation'
import type { SessionSlide } from './sessionPlan'

function postCursor(slideId: string, page: number, clientRevision: number) {
  if (typeof BroadcastChannel === 'undefined') return
  const channel = new BroadcastChannel(SESSION_CHANNEL)
  channel.postMessage({ type: 'cursor', slideId, page: normalizeSlidePage(page), clientRevision })
  channel.close()
}

export function useSessionCursor(
  slides: SessionSlide[],
  pageCounts: Readonly<Record<string, number>> = {},
) {
  const [cursor, setCursor] = useState<SessionCursor | null>(() => readStoredCursor())
  const cursorRef = useRef(cursor)
  const seenRef = useRef(0)
  const latestRef = useRef(0)
  const chainRef = useRef(Promise.resolve())
  const warnedRef = useRef(false)
  const slidesRef = useRef(slides)
  slidesRef.current = slides
  const pageCountsRef = useRef(pageCounts)
  pageCountsRef.current = pageCounts

  const applyRemote = useCallback((next: SessionCursor | null, revision: number | null) => {
    if (!next) return
    if (!shouldApplyRemoteRevision(seenRef.current, revision)) return
    if (revision !== null) seenRef.current = Math.max(seenRef.current, revision)
    const normalized: SessionCursor = { slideId: next.slideId, page: normalizeSlidePage(next.page) }
    cursorRef.current = normalized
    setCursor(normalized)
  }, [])

  useEffect(
    () => subscribeSessionCursor((next, revision) => applyRemote(next, revision)),
    [applyRemote],
  )

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(SESSION_CHANNEL)
    channel.onmessage = (event: MessageEvent<unknown>) => {
      const message = readCursorMessage(event.data)
      if (!message) return
      applyRemote({ slideId: message.slideId, page: message.page }, message.clientRevision)
    }
    return () => channel.close()
  }, [applyRemote])

  const publish = useCallback((next: SessionCursor | null) => {
    if (!next) return
    const normalized: SessionCursor = { slideId: next.slideId, page: normalizeSlidePage(next.page) }
    if (
      cursorRef.current &&
      cursorRef.current.slideId === normalized.slideId &&
      cursorRef.current.page === normalized.page
    ) {
      return
    }
    cursorRef.current = normalized
    setCursor(normalized)
    const revision = nextClientRevision(Math.max(seenRef.current, latestRef.current))
    latestRef.current = revision
    seenRef.current = revision
    postCursor(normalized.slideId, normalized.page, revision)
    chainRef.current = chainRef.current
      .then(async () => {
        if (revision !== latestRef.current || revision < seenRef.current) return
        try {
          const where = await saveSessionCursor(normalized.slideId, normalized.page, revision)
          if (where === 'shared') {
            warnedRef.current = false
            return
          }
          if (!warnedRef.current) {
            warnedRef.current = true
            notifyError('이 브라우저에만 위치를 저장했습니다. 다른 기기 화면은 따라오지 않습니다.')
          }
        } catch {
          if (!warnedRef.current) {
            warnedRef.current = true
            notifyError('진행 위치를 서버에 저장하지 못했습니다.')
          }
        }
      })
      .catch(() => {
        // 다음 이동이 막히지 않게 체인을 비운다.
      })
  }, [])

  const goBy = useCallback(
    (delta: number) => {
      publish(
        stepCursor(
          slidesRef.current,
          cursorRef.current?.slideId ?? null,
          cursorRef.current?.page ?? 1,
          delta,
          pageCountsRef.current,
        ),
      )
    },
    [publish],
  )

  const goTo = useCallback(
    (id: string) => {
      publish({ slideId: id, page: 1 })
    },
    [publish],
  )

  const goEdge = useCallback(
    (edge: 'start' | 'end') => {
      publish(edgeCursor(slidesRef.current, edge, pageCountsRef.current))
    },
    [publish],
  )

  return {
    slideId: cursor?.slideId ?? null,
    slidePage: cursor?.page ?? 1,
    goBy,
    goTo,
    goEdge,
  }
}
