import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import GameTimeRevealPage from '../game-time/GameTimeRevealPage'
import { Club } from '../../constants/clubs'
import { subscribeSessionPlan } from '../../services/sessionPlanService'
import {
  defaultSessionSlides,
  googleSlidesEmbedSrc,
  googleSlidesFromInput,
  slidesForPresentation,
  type SessionSlide,
} from './sessionPlan'

function CeremonyFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full flex-col bg-[radial-gradient(ellipse_at_center,#4c93c6_0%,#1d5d8c_46%,#123e62_100%)] text-white">
      <header className="flex shrink-0 items-start px-0 pt-0">
        <div className="bg-black px-4 py-1.5 text-sm font-medium sm:text-base">다음세대 믿음의 일꾼</div>
        <div className="mt-[1.65rem] h-px flex-1 bg-white/80" />
      </header>
      <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-6 sm:px-16">{children}</div>
      <p className="shrink-0 pb-16 text-center text-[11px] tracking-[0.16em] text-white/75 sm:text-sm">
        LEADING KIDS WORLDWIDE TO KNOW, LOVE AND SERVE CHRIST
      </p>
    </div>
  )
}

function WelcomeSlide({ title }: { title: string }) {
  return (
    <CeremonyFrame>
      <h1 className="text-center text-5xl font-semibold tracking-tight text-white sm:text-7xl">{title}</h1>
    </CeremonyFrame>
  )
}

function TitleSlide({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <CeremonyFrame>
      <div className="text-center">
        <h1 className="text-5xl font-semibold tracking-tight text-white sm:text-7xl">{title}</h1>
        {subtitle ? <p className="mt-6 text-2xl text-white/85 sm:text-4xl">{subtitle}</p> : null}
      </div>
    </CeremonyFrame>
  )
}

function PledgeSlide({ title, lines }: { title: string; lines: string[] }) {
  return (
    <CeremonyFrame>
      <div className="w-full max-w-4xl text-center">
        <h1 className="text-3xl font-semibold text-amber-300 sm:text-5xl">{title}</h1>
        <div className="mt-8 space-y-2 text-2xl leading-snug sm:text-4xl">
          {lines.map((line, lineIndex) => (
            <p key={`${lineIndex}-${line}`}>{line}</p>
          ))}
        </div>
      </div>
    </CeremonyFrame>
  )
}

function PrayerSlide({ leader }: { leader: string }) {
  return (
    <CeremonyFrame>
      <div className="text-center">
        <p className="text-sm tracking-[0.2em] text-amber-200">이번 주 인도</p>
        <h1 className="mt-4 text-5xl font-semibold text-white sm:text-7xl">기도</h1>
        <p className="mt-6 text-3xl sm:text-5xl">{leader}</p>
        <p className="mt-3 text-xl text-white/70">Prayer</p>
      </div>
    </CeremonyFrame>
  )
}

function MediaSlide({
  title,
  provider,
  sourceId,
}: {
  title: string
  provider: 'youtube' | 'drive'
  sourceId: string
}) {
  const src =
    provider === 'youtube'
      ? `https://www.youtube-nocookie.com/embed/${sourceId}?rel=0`
      : `https://drive.google.com/file/d/${sourceId}/preview`

  return (
    <div className="flex h-full min-h-0 flex-col bg-black text-white">
      <h1 className="shrink-0 px-6 pt-3 text-center text-lg font-semibold text-white">{title}</h1>
      <div className="min-h-0 flex-1 px-3 pb-14 pt-2">
        <iframe
          title={title}
          src={src}
          className="h-full w-full bg-black"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    </div>
  )
}

function GoogleSlidesFrame({ title, slidesUrl }: { title: string; slidesUrl: string }) {
  const slides = googleSlidesFromInput(slidesUrl)
  if (!slides) {
    return (
      <CeremonyFrame>
        <div className="text-center">
          <h1 className="text-4xl font-semibold text-white sm:text-6xl">{title}</h1>
          <p className="mt-6 text-2xl text-white/80">구글 슬라이드 주소를 확인해 주세요.</p>
        </div>
      </CeremonyFrame>
    )
  }

  return (
    <div className="flex h-full flex-col bg-black">
      <h1 className="shrink-0 px-6 pt-5 text-center text-2xl font-semibold text-white sm:text-3xl">{title}</h1>
      <div className="min-h-0 flex-1 px-3 pb-16 pt-3">
        <iframe
          title={title}
          src={googleSlidesEmbedSrc(slides)}
          className="h-full w-full rounded-md bg-white"
          allowFullScreen
        />
      </div>
    </div>
  )
}

function LessonSlide({ title, lines }: { title: string; lines: string[] }) {
  return (
    <CeremonyFrame>
      <div className="w-full max-w-4xl rounded-2xl bg-[#fff8ee] px-8 py-10 text-center text-stone-900 shadow-2xl sm:px-12">
        <p className="text-sm font-medium tracking-[0.18em] text-amber-800">이번 주 말씀</p>
        <h1 className="mt-4 text-3xl font-semibold leading-tight text-stone-900 sm:text-5xl">{title}</h1>
        <div className="mt-8 space-y-3 text-xl sm:text-2xl">
          {lines.map((line, lineIndex) => (
            <p key={`${lineIndex}-${line}`}>{line}</p>
          ))}
        </div>
      </div>
    </CeremonyFrame>
  )
}

function AnnouncementSlide({ lines }: { lines: string[] }) {
  return (
    <CeremonyFrame>
      <div className="w-full max-w-3xl text-center">
        <p className="text-sm tracking-[0.2em] text-amber-200">이번 주</p>
        <h1 className="mt-3 text-5xl font-semibold text-white sm:text-7xl">광 고</h1>
        <div className="mt-10 space-y-4 text-2xl sm:text-4xl">
          {lines.map((line, lineIndex) => (
            <p key={`${lineIndex}-${line}`}>{line}</p>
          ))}
        </div>
      </div>
    </CeremonyFrame>
  )
}

function ClosingSlide({ title, line }: { title: string; line: string }) {
  return (
    <CeremonyFrame>
      <div className="text-center">
        <h1 className="text-5xl font-semibold text-white sm:text-7xl">{title}</h1>
        <p className="mt-8 text-3xl sm:text-5xl">{line}</p>
      </div>
    </CeremonyFrame>
  )
}

function SlideView({ slide }: { slide: SessionSlide }) {
  switch (slide.kind) {
    case 'welcome':
      return <WelcomeSlide title={slide.title} />
    case 'title':
      return <TitleSlide title={slide.title} subtitle={slide.subtitle} />
    case 'pledge':
      return <PledgeSlide title={slide.title} lines={slide.lines} />
    case 'prayer':
      return <PrayerSlide leader={slide.leader} />
    case 'media':
      return <MediaSlide title={slide.title} provider={slide.provider} sourceId={slide.sourceId} />
    case 'sermon':
      return slide.slidesUrl?.trim() ? (
        <GoogleSlidesFrame title={slide.title} slidesUrl={slide.slidesUrl} />
      ) : (
        <TitleSlide title={slide.title} subtitle={slide.subtitle} />
      )
    case 'lesson':
      return <LessonSlide title={slide.title} lines={slide.lines} />
    case 'scores':
      return (
        <div className="absolute inset-0 overflow-auto bg-background pb-14 text-foreground">
          <GameTimeRevealPage program={slide.program === 'tnt' ? Club.TNT : Club.SPARKS} />
        </div>
      )
    case 'announcement':
      return <AnnouncementSlide lines={slide.lines} />
    case 'closing':
      return <ClosingSlide title={slide.title} line={slide.line} />
  }
}

export default function SessionStagePage() {
  const [plan, setPlan] = useState<SessionSlide[]>(defaultSessionSlides)
  const [index, setIndex] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const slides = slidesForPresentation(plan)
  const total = slides.length
  const slide = slides[Math.min(index, Math.max(0, total - 1))]

  useEffect(
    () =>
      subscribeSessionPlan((next) => {
        setPlan(next)
        const visible = slidesForPresentation(next)
        setIndex((current) => (visible.length === 0 ? 0 : Math.min(current, visible.length - 1)))
      }),
    [],
  )

  const go = useCallback((next: number) => {
    if (total === 0) return
    setIndex(Math.min(total - 1, Math.max(0, next)))
  }, [total])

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

      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault()
        go(index + 1)
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        go(index - 1)
      } else if (event.key === 'Home') {
        event.preventDefault()
        go(0)
      } else if (event.key === 'End') {
        event.preventDefault()
        go(total - 1)
      } else if (event.key === 'f' || event.key === 'F') {
        const stage = document.getElementById('session-stage')
        if (!stage) return
        if (document.fullscreenElement) {
          void document.exitFullscreen()
        } else {
          void stage.requestFullscreen()
        }
      }
    }

    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [go, index, menuOpen, total])

  return (
    <div
      id="session-stage"
      className={`group/stage relative h-dvh overflow-hidden bg-black ${isFullscreen ? 'is-fullscreen' : ''}`}
    >
      {slide ? <SlideView key={slide.id} slide={slide} /> : null}

      <div className="absolute inset-x-0 bottom-0 z-50 flex items-center justify-between gap-3 bg-black/55 px-3 py-2 text-sm text-white backdrop-blur">
        <p className="min-w-0 truncate">
          {index + 1} / {total}
          <span className="ml-2 text-white/80">{slide?.label}</span>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            className="rounded-md px-3 py-1.5 hover:bg-white/15 disabled:opacity-40"
            onClick={() => go(index - 1)}
            disabled={index === 0}
          >
            이전
          </button>
          <button
            type="button"
            className="rounded-md px-3 py-1.5 hover:bg-white/15 disabled:opacity-40"
            onClick={() => go(index + 1)}
            disabled={index === total - 1}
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
          <Link to="/session/edit" className="rounded-md px-3 py-1.5 hover:bg-white/15">
            순서 편집
          </Link>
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
            onClick={() => {
              const stage = document.getElementById('session-stage')
              if (!stage) return
              if (document.fullscreenElement) {
                void document.exitFullscreen()
              } else {
                void stage.requestFullscreen()
              }
            }}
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
                ← → 로도 넘길 수 있습니다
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
              {slides.map((item, itemIndex) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`w-full rounded-md px-2 py-1.5 text-left text-sm ${
                      itemIndex === index ? 'bg-white text-slate-950' : 'hover:bg-white/10'
                    }`}
                    onClick={() => {
                      go(itemIndex)
                      closeOrderMenu()
                    }}
                  >
                    {itemIndex + 1}. {item.label}
                  </button>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      ) : null}
    </div>
  )
}
