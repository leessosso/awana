import { useCallback, useEffect, useRef, useState } from 'react'
import { notifyError } from '../../lib/notify'
import {
  readStoredCursor,
  saveSessionCursor,
  subscribeSessionCursor,
} from '../../services/sessionPlanService'
import {
  SESSION_CHANNEL,
  edgeSlide,
  nextClientRevision,
  readCursorMessage,
  shouldApplyRemoteRevision,
  stepSlide,
} from './sessionNavigation'
import type { SessionSlide } from './sessionPlan'

function postCursor(slideId: string, clientRevision: number) {
  if (typeof BroadcastChannel === 'undefined') return
  const channel = new BroadcastChannel(SESSION_CHANNEL)
  channel.postMessage({ type: 'cursor', slideId, clientRevision })
  channel.close()
}

export function useSessionCursor(slides: SessionSlide[]) {
  const [slideId, setSlideId] = useState<string | null>(() => readStoredCursor())
  const slideIdRef = useRef(slideId)
  const seenRef = useRef(0)
  const latestRef = useRef(0)
  const chainRef = useRef(Promise.resolve())
  const warnedRef = useRef(false)
  const slidesRef = useRef(slides)
  slidesRef.current = slides

  const applyRemote = useCallback((nextId: string | null, revision: number | null) => {
    if (!nextId) return
    if (!shouldApplyRemoteRevision(seenRef.current, revision)) return
    if (revision !== null) seenRef.current = Math.max(seenRef.current, revision)
    slideIdRef.current = nextId
    setSlideId(nextId)
  }, [])

  useEffect(
    () => subscribeSessionCursor((nextId, revision) => applyRemote(nextId, revision)),
    [applyRemote],
  )

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(SESSION_CHANNEL)
    channel.onmessage = (event: MessageEvent<unknown>) => {
      const message = readCursorMessage(event.data)
      if (!message) return
      applyRemote(message.slideId, message.clientRevision)
    }
    return () => channel.close()
  }, [applyRemote])

  const publish = useCallback((nextId: string | null) => {
    if (!nextId || nextId === slideIdRef.current) return
    slideIdRef.current = nextId
    setSlideId(nextId)
    const revision = nextClientRevision(Math.max(seenRef.current, latestRef.current))
    latestRef.current = revision
    seenRef.current = revision
    postCursor(nextId, revision)
    chainRef.current = chainRef.current
      .then(async () => {
        if (revision !== latestRef.current || revision < seenRef.current) return
        try {
          const where = await saveSessionCursor(nextId, revision)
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
      publish(stepSlide(slidesRef.current, slideIdRef.current, delta))
    },
    [publish],
  )

  const goTo = useCallback(
    (id: string) => {
      publish(id)
    },
    [publish],
  )

  const goEdge = useCallback(
    (edge: 'start' | 'end') => {
      publish(edgeSlide(slidesRef.current, edge))
    },
    [publish],
  )

  return { slideId, goBy, goTo, goEdge }
}
