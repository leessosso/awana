import { useCallback, useEffect, useRef, useState } from 'react'
import { notifyError } from '../../lib/notify'
import { loadSessionPlan, saveSessionPlan, subscribeSessionPlan } from '../../services/sessionPlanService'
import {
  SESSION_CHANNEL,
  TEXT_SAVE_DELAY_MS,
  nextClientRevision,
  readPlanMessage,
  shouldApplyRemoteRevision,
} from './sessionNavigation'
import { normalizeSessionSlides, parseSessionSlides, type SessionSlide } from './sessionPlan'

export type PlanSaveStatus = 'idle' | 'saving' | 'saved' | 'local'

function postPlan(slides: SessionSlide[], clientRevision: number) {
  if (typeof BroadcastChannel === 'undefined') return
  const channel = new BroadcastChannel(SESSION_CHANNEL)
  channel.postMessage({ type: 'plan', slides, clientRevision })
  channel.close()
}

export function useSessionPlan() {
  const [slides, setSlides] = useState<SessionSlide[]>(() => loadSessionPlan())
  const [status, setStatus] = useState<PlanSaveStatus>('idle')
  const slidesRef = useRef(slides)
  const dirtyRef = useRef(false)
  const seenRef = useRef(0)
  const latestRef = useRef(0)
  const timerRef = useRef<number | null>(null)
  const chainRef = useRef(Promise.resolve())

  const applyRemote = useCallback((next: SessionSlide[], revision: number | null) => {
    if (dirtyRef.current) return
    if (!shouldApplyRemoteRevision(seenRef.current, revision)) return
    if (revision !== null) seenRef.current = Math.max(seenRef.current, revision)
    slidesRef.current = next
    setSlides(next)
  }, [])

  useEffect(
    () => subscribeSessionPlan((next, revision) => applyRemote(next, revision)),
    [applyRemote],
  )

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(SESSION_CHANNEL)
    channel.onmessage = (event: MessageEvent<unknown>) => {
      const message = readPlanMessage(event.data)
      if (!message) return
      const parsed = parseSessionSlides(message.slides)
      if (!parsed) return
      applyRemote(parsed, message.clientRevision)
    }
    return () => channel.close()
  }, [applyRemote])

  useEffect(
    () => () => {
      if (timerRef.current === null) return
      window.clearTimeout(timerRef.current)
      timerRef.current = null
      const revision = latestRef.current
      const normalized = normalizeSessionSlides(slidesRef.current)
      void saveSessionPlan(normalized, revision).catch(() => {
        notifyError('진행 순서를 서버에 저장하지 못했습니다.')
      })
    },
    [],
  )

  const writeSlides = useCallback((next: SessionSlide[], immediate: boolean) => {
    slidesRef.current = next
    setSlides(next)
    dirtyRef.current = true
    const revision = nextClientRevision(Math.max(seenRef.current, latestRef.current))
    latestRef.current = revision
    seenRef.current = revision
    const normalized = normalizeSessionSlides(next)
    postPlan(normalized, revision)

    const send = () => {
      chainRef.current = chainRef.current
        .then(async () => {
          if (revision !== latestRef.current) return
          if (revision < seenRef.current) {
            dirtyRef.current = false
            return
          }
          setStatus('saving')
          try {
            const where = await saveSessionPlan(normalized, revision)
            if (revision !== latestRef.current) return
            dirtyRef.current = false
            setStatus(where === 'shared' ? 'saved' : 'local')
            if (where !== 'shared') {
              notifyError('이 브라우저에만 저장했습니다. 다른 기기에는 보이지 않습니다.')
            }
          } catch {
            if (revision !== latestRef.current) return
            setStatus('local')
            notifyError('진행 순서를 서버에 저장하지 못했습니다.')
          }
        })
        .catch(() => {
          // 다음 저장이 막히지 않게 체인을 비운다.
        })
    }

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (immediate) {
      send()
      return
    }
    setStatus('saving')
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      send()
    }, TEXT_SAVE_DELAY_MS)
  }, [])

  const updateSlides = useCallback(
    (recipe: (current: SessionSlide[]) => SessionSlide[], immediate: boolean) => {
      writeSlides(recipe(slidesRef.current), immediate)
    },
    [writeSlides],
  )

  return { slides, status, updateSlides }
}
