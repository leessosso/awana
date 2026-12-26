import { useCallback, useEffect, useMemo, useState } from 'react'
import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { SESSION_CHANNEL, readReloadMessage } from './sessionNavigation'
import { googleSlidesFromInput, type GoogleSlidesRef, type SessionSlide } from './sessionPlan'

GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const DEFAULT_SLIDES_PROXY_URL = 'https://awana-slides.leessosso.uk'

function proxyOrigin(): string {
  const configured = import.meta.env.VITE_SLIDES_PROXY_URL
  const value = typeof configured === 'string' && configured.trim() ? configured.trim() : DEFAULT_SLIDES_PROXY_URL
  return value.replace(/\/+$/, '')
}

export function slidesPdfProxyUrl(ref: GoogleSlidesRef, reloadToken = 0): string | null {
  if (ref.mode !== 'file') return null
  const query = new URLSearchParams({ id: ref.id })
  if (reloadToken > 0) query.set('t', String(reloadToken))
  return `${proxyOrigin()}/pdf?${query.toString()}`
}

export type SlidePdfState =
  | { status: 'loading'; doc: null; totalPages: 0 }
  | { status: 'ready'; doc: PDFDocumentProxy; totalPages: number }
  | { status: 'error'; doc: null; totalPages: 0 }

const pdfCache = new Map<string, Promise<PDFDocumentProxy>>()

function loadPdf(ref: GoogleSlidesRef, reloadToken: number): Promise<PDFDocumentProxy> | null {
  const url = slidesPdfProxyUrl(ref, reloadToken)
  if (!url) return null

  const cacheKey = `${ref.id}:${reloadToken}`
  const cached = pdfCache.get(cacheKey)
  if (cached) return cached

  // 같은 슬라이드의 예전 캐시 버스터 항목을 정리한다.
  for (const key of pdfCache.keys()) {
    if (key.startsWith(`${ref.id}:`) && key !== cacheKey) {
      pdfCache.delete(key)
    }
  }

  const task = getDocument({ url, withCredentials: false })
  const promise = task.promise.catch((error) => {
    pdfCache.delete(cacheKey)
    throw error
  })
  pdfCache.set(cacheKey, promise)
  return promise
}

function postSlidesReload(reloadToken: number) {
  if (typeof BroadcastChannel === 'undefined') return
  const channel = new BroadcastChannel(SESSION_CHANNEL)
  channel.postMessage({ type: 'slides-reload', reloadToken })
  channel.close()
}

export function useSessionSlidesPdf(slides: SessionSlide[]) {
  const [reloadToken, setReloadToken] = useState(0)
  const [decks, setDecks] = useState<Record<string, SlidePdfState>>({})

  const targets = useMemo(() => {
    const items: Array<{ slideId: string; ref: GoogleSlidesRef }> = []
    for (const slide of slides) {
      if (slide.kind !== 'sermon' || !slide.slidesUrl?.trim()) continue
      const ref = googleSlidesFromInput(slide.slidesUrl)
      if (ref?.mode === 'file') {
        items.push({ slideId: slide.id, ref })
      }
    }
    return items
  }, [slides])

  const targetKey = useMemo(
    () => targets.map((item) => `${item.slideId}:${item.ref.id}`).join('|'),
    [targets],
  )

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(SESSION_CHANNEL)
    channel.onmessage = (event: MessageEvent<unknown>) => {
      const message = readReloadMessage(event.data)
      if (!message) return
      setReloadToken((current) => (message.reloadToken > current ? message.reloadToken : current))
    }
    return () => channel.close()
  }, [])

  useEffect(() => {
    if (targets.length === 0) {
      setDecks({})
      return
    }

    let cancelled = false
    setDecks((previous) => {
      const next: Record<string, SlidePdfState> = {}
      for (const { slideId } of targets) {
        const existing = previous[slideId]
        next[slideId] =
          reloadToken === 0 && existing?.status === 'ready'
            ? existing
            : { status: 'loading', doc: null, totalPages: 0 }
      }
      return next
    })

    for (const { slideId, ref } of targets) {
      const promise = loadPdf(ref, reloadToken)
      if (!promise) continue
      promise
        .then((doc) => {
          if (cancelled) return
          setDecks((previous) => ({
            ...previous,
            [slideId]: { status: 'ready', doc, totalPages: doc.numPages },
          }))
        })
        .catch(() => {
          if (cancelled) return
          setDecks((previous) => ({
            ...previous,
            [slideId]: { status: 'error', doc: null, totalPages: 0 },
          }))
        })
    }

    return () => {
      cancelled = true
    }
    // targetKey는 targets의 slideId·presentationId 조합을 대표한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey, reloadToken])

  const pageCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const [slideId, state] of Object.entries(decks)) {
      if (state.status === 'ready' && state.totalPages > 0) {
        counts[slideId] = state.totalPages
      }
    }
    return counts
  }, [decks])

  const reloadSlides = useCallback(() => {
    const nextToken = Date.now()
    setReloadToken(nextToken)
    postSlidesReload(nextToken)
  }, [])

  return { decks, pageCounts, reloadSlides }
}
