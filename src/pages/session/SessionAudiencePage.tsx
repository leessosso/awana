import { useEffect, useState } from 'react'
import { notifyError } from '../../lib/notify'
import { SessionSlideView } from './SessionSlideView'
import { resolvePresentation } from './sessionNavigation'
import { useSessionSlidesPdf } from './slidesPdf'
import { useSessionCursor } from './useSessionCursor'
import { useSessionPlan } from './useSessionPlan'
import { useSlideKeyboard } from './useSlideKeyboard'
import type { SlideKeyAction } from './sessionNavigation'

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

export default function SessionAudiencePage() {
  const { slides } = useSessionPlan()
  const { decks, pageCounts } = useSessionSlidesPdf(slides)
  const { slideId, slidePage, goBy, goEdge } = useSessionCursor(slides, pageCounts)
  const view = resolvePresentation(slides, slideId, slidePage, pageCounts)
  const [isFullscreen, setIsFullscreen] = useState(false)

  useSlideKeyboard((action) => runAction(action, goBy, goEdge))

  useEffect(() => {
    const onFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => document.removeEventListener('fullscreenchange', onFullscreen)
  }, [])

  const toggleFullscreen = () => {
    const stage = document.getElementById('session-audience')
    if (!stage) return
    if (document.fullscreenElement) {
      void document.exitFullscreen()
      return
    }
    void stage.requestFullscreen().catch(() => {
      notifyError('전체화면으로 바꾸지 못했습니다.')
    })
  }

  return (
    <div id="session-audience" className="group relative h-dvh overflow-hidden bg-black">
      {view.slide ? (
        <SessionSlideView
          key={view.slide.id}
          slide={view.slide}
          page={view.page}
          pdfDeck={decks[view.slide.id]}
        />
      ) : null}
      <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 bg-black/55 px-3 py-2 text-sm text-white opacity-0 backdrop-blur transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <p>
          {view.total === 0 ? '0 / 0' : `${view.index + 1} / ${view.total}`}
          <span className="ml-2 text-white/80">
            {view.slide?.label}
            {view.slideTotalPages > 1 ? ` (${view.page} / ${view.slideTotalPages})` : ''}
          </span>
        </p>
        <button type="button" className="rounded-md px-3 py-1.5 hover:bg-white/15" onClick={toggleFullscreen}>
          {isFullscreen ? '전체화면 종료' : '전체화면'}
        </button>
      </div>
    </div>
  )
}
