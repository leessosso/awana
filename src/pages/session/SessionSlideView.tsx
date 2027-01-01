import type { ReactNode } from 'react'
import GameTimeRevealPage from '../game-time/GameTimeRevealPage'
import { Club } from '../../constants/clubs'
import { PdfSlideCanvas } from './PdfSlideCanvas'
import {
  googleSlidesEmbedSrc,
  googleSlidesFromInput,
  type SessionSlide,
} from './sessionPlan'
import type { SlidePdfState } from './slidesPdf'
import './sessionSlideFonts.css'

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

function PreviewNote({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="flex h-full items-center justify-center bg-slate-950 px-6 text-center text-white">
      <div>
        <p className="text-sm text-white/65">{detail}</p>
        <h2 className="mt-2 text-3xl font-semibold">{title}</h2>
      </div>
    </div>
  )
}

function SermonSlide({
  title,
  subtitle,
  slidesUrl,
  page,
  pdfDeck,
  preview,
}: {
  title: string
  subtitle?: string
  slidesUrl?: string
  page: number
  pdfDeck?: SlidePdfState
  preview: boolean
}) {
  if (!slidesUrl?.trim()) {
    return <TitleSlide title={title} subtitle={subtitle} />
  }

  const ref = googleSlidesFromInput(slidesUrl)
  if (ref?.mode === 'file') {
    if (pdfDeck?.status === 'ready' && pdfDeck.doc) {
      return <PdfSlideCanvas doc={pdfDeck.doc} page={page} title={title} />
    }
    if (pdfDeck?.status === 'loading') {
      return <PreviewNote title={title} detail="슬라이드를 불러오는 중입니다" />
    }
  }

  if (preview) {
    return <PreviewNote title={title} detail="구글 슬라이드는 오른쪽 화면에서 열립니다" />
  }

  return <GoogleSlidesFrame title={title} slidesUrl={slidesUrl} />
}

function SlideBody({
  slide,
  page,
  pdfDeck,
  preview,
}: {
  slide: SessionSlide
  page: number
  pdfDeck?: SlidePdfState
  preview: boolean
}) {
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
      return (
        <SermonSlide
          title={slide.title}
          subtitle={slide.subtitle}
          slidesUrl={slide.slidesUrl}
          page={page}
          pdfDeck={pdfDeck}
          preview={preview}
        />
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

export function SessionSlideView({
  slide,
  page = 1,
  pdfDeck,
  preview = false,
}: {
  slide: SessionSlide
  page?: number
  pdfDeck?: SlidePdfState
  preview?: boolean
}) {
  let content: ReactNode = <SlideBody slide={slide} page={page} pdfDeck={pdfDeck} preview={preview} />
  if (preview && slide.kind === 'media') {
    content = <PreviewNote title={slide.title} detail="영상은 오른쪽 화면에서 재생됩니다" />
  } else if (preview && slide.kind === 'scores') {
    content = <PreviewNote title={slide.title} detail="점수판은 오른쪽 화면에서 열립니다" />
  }
  return <div className="session-slide h-full">{content}</div>
}
