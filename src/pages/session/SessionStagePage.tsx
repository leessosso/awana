import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { notifyError } from '../../lib/notify'
import { SessionSlideView } from './SessionSlideView'
import { openAudienceWindow } from './openAudienceWindow'
import { resolvePresentation, type SlideKeyAction } from './sessionNavigation'
import { slidesForPresentation } from './sessionPlan'
import { useSessionSlidesPdf } from './slidesPdf'
import { useSessionCursor } from './useSessionCursor'
import { useSessionPlan } from './useSessionPlan'
import { useSlideKeyboard } from './useSlideKeyboard'

function runAction(
  action: SlideKeyAction,
  goBy: (delta: number) => void,
  goEdge: (edge: 'start' | 'end') => void,
) {
  if (action === 'next') goBy(1)
  else if (action === 'prev') goBy(-1)
  else if (action === 'start') goEdge('start')
  else goEdge('end')
}

export default function SessionStagePage() {
  const { slides } = useSessionPlan()
  const { decks, pageCounts } = useSessionSlidesPdf(slides)
  const { slideId, slidePage, goBy, goTo, goEdge } = useSessionCursor(slides, pageCounts)
  const view = resolvePresentation(slides, slideId, slidePage, pageCounts)
  const [menuOpen, setMenuOpen] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const { index, total, slide } = view
  const order = slidesForPresentation(slides)

  useSlideKeyboard((action) => runAction(action, goBy, goEdge))

  const closeOrderMenu = () => setMenuOpen(false)

  useEffect(() => {
    const onFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => document.removeEventListener('fullscreenchange', onFullscreen)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menuOpen) {
        event.preventDefault()
        event.stopPropagation()
        event.stopImmediatePropagation()
        setMenuOpen(false)
        return
      }

      const target = event.target
      if (target instanceof HTMLElement && target.closest('iframe, input, textarea')) return
      if (event.key !== 'f' && event.key !== 'F') return

      const stage = document.getElementById('session-stage')
      if (!stage) return
      if (document.fullscreenElement) {
        void document.exitFullscreen()
      } else {
        void stage.requestFullscreen()
      }
    }

    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [menuOpen])

  const toggleFullscreen = () => {
    const stage = document.getElementById('session-stage')
    if (!stage) return
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else {
      void stage.requestFullscreen()
    }
  }

  const openAudience = () => {
    const popup = openAudienceWindow()
    if (!popup) notifyError('오른쪽 화면을 열지 못했습니다. 팝업이 막혀 있는지 확인해 주세요.')
  }

  return (
    <div
      id="session-stage"
      className={`group/stage relative h-dvh overflow-hidden bg-black ${isFullscreen ? 'is-fullscreen' : ''}`}
    >
      {slide ? (
        <SessionSlideView key={slide.id} slide={slide} page={view.page} pdfDeck={decks[slide.id]} />
      ) : null}

      <div className="absolute inset-x-0 bottom-0 z-50 flex items-center justify-between gap-3 bg-black/55 px-3 py-2 text-sm text-white backdrop-blur">
        <p className="min-w-0 truncate">
          {total === 0 ? '0 / 0' : `${index + 1} / ${total}`}
          <span className="ml-2 text-white/80">
            {slide?.label}
            {view.slideTotalPages > 1 ? ` (${view.page} / ${view.slideTotalPages})` : ''}
          </span>
        </p>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            className="rounded-md px-3 py-1.5 hover:bg-white/15 disabled:opacity-40"
            onClick={() => goBy(-1)}
            disabled={!view.canGoPrev}
          >
            이전
          </button>
          <button
            type="button"
            className="rounded-md px-3 py-1.5 hover:bg-white/15 disabled:opacity-40"
            onClick={() => goBy(1)}
            disabled={!view.canGoNext}
          >
            다음
          </button>
          <button
            type="button"
            className="rounded-md px-3 py-1.5 hover:bg-white/15"
            aria-expanded={menuOpen}
            aria-controls="session-order-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            순서
          </button>
          <Link to="/session/present" className="rounded-md px-3 py-1.5 hover:bg-white/15">
            진행대
          </Link>
          <button type="button" className="rounded-md px-3 py-1.5 hover:bg-white/15" onClick={openAudience}>
            오른쪽 화면
          </button>
          <Link
            to="/dashboard"
            className="rounded-md px-3 py-1.5 hover:bg-white/15"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen()
            }}
          >
            돌아가기
          </Link>
          <button
            type="button"
            className="hidden rounded-md px-3 py-1.5 hover:bg-white/15 sm:inline"
            onClick={toggleFullscreen}
          >
            {isFullscreen ? '전체화면 종료' : '전체화면'}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div className="absolute inset-0 z-40">
          <div
            className="absolute inset-0 bg-black/50"
            onPointerDown={(event) => {
              event.stopPropagation()
            }}
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              closeOrderMenu()
            }}
          />
          <aside
            id="session-order-menu"
            aria-label="순서"
            className="absolute bottom-14 right-0 top-0 flex w-72 max-w-full flex-col border-l border-white/10 bg-slate-950/95 text-white"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 items-center gap-2 border-b border-white/10 px-3 py-2">
              <p className="min-w-0 flex-1 text-xs leading-snug tracking-wide text-white/60">
                방향키와 스페이스로도 넘길 수 있습니다
              </p>
              <button
                type="button"
                aria-label="순서 닫기"
                className="inline-flex h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-md px-2.5 text-sm text-white hover:bg-white/15"
                onClick={closeOrderMenu}
              >
                <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true" fill="none">
                  <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                닫기
              </button>
            </div>
            <ol className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
              {order.map((item) => {
                const itemIndex = resolvePresentation(slides, item.id).index
                const current = item.id === slide?.id
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`w-full rounded-md px-2 py-1.5 text-left text-sm ${
                        current ? 'bg-white text-slate-950' : 'hover:bg-white/10'
                      }`}
                      onClick={() => {
                        goTo(item.id)
                        closeOrderMenu()
                      }}
                    >
                      {itemIndex + 1}. {item.label}
                    </button>
                  </li>
                )
              })}
            </ol>
          </aside>
        </div>
      ) : null}
    </div>
  )
}
