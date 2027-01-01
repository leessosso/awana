import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageTitle } from '../../components/ui/PageTitle'
import { notifyError, notifyQuiet } from '../../lib/notify'
import { SlideFields } from './SessionSlideFields'
import { SessionSlideView } from './SessionSlideView'
import { openAudienceWindow } from './openAudienceWindow'
import {
  cursorAfterRemove,
  insertSlide,
  moveSlide,
  removeSlide,
  resolvePresentation,
  type SlideKeyAction,
} from './sessionNavigation'
import {
  addableKinds,
  cloneDefaultSlides,
  createSlide,
  googleSlidesFromInput,
  slideKindLabels,
  slidesForPresentation,
  type SessionSlide,
} from './sessionPlan'
import { useSessionSlidesPdf, type SlidePdfState } from './slidesPdf'
import { useSessionCursor } from './useSessionCursor'
import { useSessionPlan, type PlanSaveStatus } from './useSessionPlan'
import { useSlideKeyboard } from './useSlideKeyboard'

function saveLabel(status: PlanSaveStatus) {
  switch (status) {
    case 'saving':
      return '저장 중'
    case 'saved':
      return '저장됨'
    case 'local':
      return '이 기기에만 저장됨'
    default:
      return '실시간'
  }
}

function runAction(action: SlideKeyAction, goBy: (delta: number) => void, goEdge: (edge: 'start' | 'end') => void) {
  if (action === 'next') goBy(1)
  else if (action === 'prev') goBy(-1)
  else if (action === 'start') goEdge('start')
  else goEdge('end')
}

function formatSlideHeading(prefix: string, slide: SessionSlide | null, page: number, totalPages: number) {
  if (!slide) return prefix
  if (totalPages > 1) return `${prefix} · ${slide.label} (${page} / ${totalPages})`
  return `${prefix} · ${slide.label}`
}

function PreviewFrame({
  label,
  slide,
  page = 1,
  pdfDeck,
  action,
}: {
  label: string
  slide: SessionSlide | null
  page?: number
  pdfDeck?: SlidePdfState
  action?: ReactNode
}) {
  return (
    <section className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-foreground">{label}</h2>
        {action}
      </div>
      <div className="relative min-h-40 flex-1 overflow-hidden rounded-xl bg-black">
        {slide ? (
          <SessionSlideView slide={slide} page={page} pdfDeck={pdfDeck} preview />
        ) : (
          <p className="flex h-full items-center justify-center px-4 text-sm text-white/70">
            다음 순서가 없습니다
          </p>
        )}
      </div>
    </section>
  )
}

export default function SessionPresentPage() {
  const { slides, status, updateSlides } = useSessionPlan()
  const { decks, pageCounts, reloadSlides } = useSessionSlidesPdf(slides)
  const { slideId, slidePage, goBy, goTo, goEdge } = useSessionCursor(slides, pageCounts)
  const view = resolvePresentation(slides, slideId, slidePage, pageCounts)
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = slides.find((slide) => slide.id === (editingId ?? view.slide?.id)) ?? null
  const editingIndex = editing ? slides.findIndex((slide) => slide.id === editing.id) : -1
  const visibleIds = new Set(slidesForPresentation(slides).map((slide) => slide.id))
  const liveHasPdfSlides = Boolean(
    view.slide?.kind === 'sermon' &&
      view.slide.slidesUrl?.trim() &&
      googleSlidesFromInput(view.slide.slidesUrl)?.mode === 'file',
  )

  useSlideKeyboard((action) => runAction(action, goBy, goEdge))

  const openAudience = () => {
    const popup = openAudienceWindow()
    if (!popup) {
      notifyError('오른쪽 화면을 열지 못했습니다. 팝업이 막혀 있는지 확인해 주세요.')
    }
  }

  const changeSlide = (next: SessionSlide) => {
    updateSlides(
      (current) => current.map((slide) => (slide.id === next.id ? next : slide)),
      false,
    )
  }

  const move = (direction: -1 | 1) => {
    if (!editing) return
    updateSlides((current) => moveSlide(current, editing.id, direction), true)
  }

  const remove = () => {
    if (!editing) return
    if (slides.length <= 1) {
      notifyError('마지막 순서는 빼지 않습니다.')
      return
    }
    const removedId = editing.id
    const removedIndex = slides.findIndex((slide) => slide.id === removedId)
    const kept = removeSlide(slides, removedId)
    const nextEdit = kept[Math.min(removedIndex, kept.length - 1)]?.id ?? null
    updateSlides(() => kept, true)
    if (slideId === removedId) {
      const nextLive = cursorAfterRemove(slides, removedId, removedId)
      if (nextLive) goTo(nextLive)
    }
    setEditingId(nextEdit)
    notifyQuiet('순서를 뺐습니다.')
  }

  const add = (kind: SessionSlide['kind']) => {
    const slide = createSlide(kind)
    const afterId = editing?.id ?? view.slide?.id ?? null
    if (slidesForPresentation(insertSlide(slides, afterId, slide)).some((item) => item.id === slide.id)) {
      goTo(slide.id)
    }
    updateSlides((current) => insertSlide(current, afterId, slide), true)
    setEditingId(slide.id)
    notifyQuiet('순서를 추가했습니다.')
  }

  const restore = () => {
    const restored = cloneDefaultSlides()
    updateSlides(() => restored, true)
    setEditingId(restored[0]?.id ?? null)
    if (restored[0]) goTo(restored[0].id)
    notifyQuiet('기본 순서로 되돌렸습니다.')
  }

  const handleReloadSlides = () => {
    reloadSlides()
    notifyQuiet('구글 슬라이드를 새로 불러옵니다.')
  }

  return (
    <div className="flex flex-col gap-4 py-4 lg:h-[calc(100dvh-6rem)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <PageTitle>진행대</PageTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            순서를 고치면 오른쪽 화면에 바로 반영됩니다. 방향키, Page Up/Down, 스페이스로 넘깁니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="px-1 text-sm text-muted-foreground" aria-live="polite">
            {saveLabel(status)}
          </p>
          <Button type="button" onClick={openAudience}>
            오른쪽 화면에 띄우기
          </Button>
          <Button type="button" variant="outline" asChild>
            <Link to="/session">한 화면으로 보기</Link>
          </Button>
          <Button type="button" variant="outline" onClick={restore}>
            기본 순서
          </Button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 items-start gap-4 lg:grid-cols-[minmax(18rem,24rem)_minmax(0,1fr)]">
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto lg:h-full">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => goBy(-1)} disabled={!view.canGoPrev}>
              이전
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => goBy(1)} disabled={!view.canGoNext}>
              다음
            </Button>
            {addableKinds.map((kind) => (
              <Button key={kind} type="button" variant="outline" size="sm" onClick={() => add(kind)}>
                {slideKindLabels[kind]} 추가
              </Button>
            ))}
          </div>
          <ol className="max-h-80 shrink-0 space-y-1 overflow-y-auto rounded-xl border p-2">
            {slides.map((item, index) => {
              const live = item.id === view.slide?.id
              const selected = item.id === editing?.id
              const hidden = !visibleIds.has(item.id)
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={live ? 'true' : undefined}
                    className={`w-full rounded-md px-3 py-2 text-left text-sm ${
                      live
                        ? 'bg-primary text-primary-foreground'
                        : selected
                          ? 'bg-muted text-foreground'
                          : 'hover:bg-muted/60'
                    }`}
                    onClick={() => {
                      setEditingId(item.id)
                      if (!hidden) goTo(item.id)
                    }}
                  >
                    <span className={live ? 'text-primary-foreground/70' : 'text-muted-foreground'}>
                      {index + 1}.{' '}
                    </span>
                    {item.label || '이름 없음'}
                    <span className={`ml-2 text-xs ${live ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                      {slideKindLabels[item.kind]}
                    </span>
                    {hidden ? (
                      <span className="ml-2 text-xs text-muted-foreground">진행에서 숨김</span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ol>
          {editing ? (
            <div className="space-y-4 rounded-xl border p-4">
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => move(-1)} disabled={editingIndex <= 0}>
                  위로
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => move(1)}
                  disabled={editingIndex < 0 || editingIndex >= slides.length - 1}
                >
                  아래로
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={remove}>
                  삭제
                </Button>
              </div>
              <SlideFields slide={editing} onChange={changeSlide} onReloadSlides={handleReloadSlides} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">왼쪽에서 순서를 고르거나 추가하세요.</p>
          )}
        </div>

        <div className="flex h-[42rem] flex-col gap-4 lg:h-full lg:min-h-0">
          <PreviewFrame
            label={formatSlideHeading('지금', view.slide, view.page, view.slideTotalPages)}
            slide={view.slide}
            page={view.page}
            pdfDeck={view.slide ? decks[view.slide.id] : undefined}
            action={
              liveHasPdfSlides ? (
                <Button type="button" variant="outline" size="sm" onClick={handleReloadSlides}>
                  슬라이드 새로 불러오기
                </Button>
              ) : undefined
            }
          />
          <div className="flex h-44 shrink-0 flex-col">
            <PreviewFrame
              label={formatSlideHeading('다음', view.next, view.nextPage, view.nextTotalPages)}
              slide={view.next}
              page={view.nextPage}
              pdfDeck={view.next ? decks[view.next.id] : undefined}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
