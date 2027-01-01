import type { ReactNode } from 'react'
import GameTimeRevealPage from '../game-time/GameTimeRevealPage'
import { Club } from '../../constants/clubs'
import { PdfSlideCanvas } from './PdfSlideCanvas'
import { FitSlideContent } from './FitSlideContent'
import {
  googleSlidesEmbedSrc,
  googleSlidesFromInput,
  type SessionSlide,
} from './sessionPlan'
import type { SlidePdfState } from './slidesPdf'
import './sessionSlideFonts.css'

function CeremonyFrame({ children, card = false }: { children: ReactNode; card?: boolean }) {
  return (
    <div className="slide-frame flex h-full flex-col bg-[radial-gradient(ellipse_at_center,#4c93c6_0%,#1d5d8c_46%,#123e62_100%)] text-white">
      <header className="slide-header">
        <div className="slide-header-label">다음세대 믿음의 일꾼</div>
        <div className="slide-header-line" />
      </header>
      <div className="slide-main">
        {card ? (
          <div className="slide-lesson-card">
            <FitSlideContent>{children}</FitSlideContent>
          </div>
        ) : (
          <FitSlideContent>{children}</FitSlideContent>
        )}
      </div>
      <p className="slide-footer">
        LEADING KIDS WORLDWIDE TO KNOW, LOVE AND SERVE CHRIST
      </p>
    </div>
  )
}

function SlideLines({ lines }: { lines: string[] }) {
  return (
    <div className="slide-lines">
      {lines.map((line, lineIndex) => (
        <p key={`${lineIndex}-${line}`}>{line}</p>
      ))}
    </div>
  )
}

function WelcomeSlide({ title }: { title: string }) {
  return (
    <CeremonyFrame>
      <h1 className="slide-display text-white">{title}</h1>
    </CeremonyFrame>
  )
}

function TitleSlide({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <CeremonyFrame>
      <h1 className="slide-display text-white">{title}</h1>
      {subtitle ? <p className="slide-subtitle">{subtitle}</p> : null}
    </CeremonyFrame>
  )
}

function PledgeSlide({ title, lines }: { title: string; lines: string[] }) {
  return (
    <CeremonyFrame>
      <h1 className="slide-heading text-amber-300">{title}</h1>
      <SlideLines lines={lines} />
    </CeremonyFrame>
  )
}

function PrayerSlide({ leader }: { leader: string }) {
  return (
    <CeremonyFrame>
      <p className="slide-eyebrow text-amber-200">이번 주 인도</p>
      <h1 className="slide-display text-white">기도</h1>
      <p className="slide-subtitle slide-prayer-leader">{leader}</p>
      <p className="slide-small text-white/70">Prayer</p>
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
      <div className="min-h-0 flex-1">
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
        <FitSlideContent>
          <h1 className="slide-display text-white">{title}</h1>
          <p className="slide-subtitle">구글 슬라이드 주소를 확인해 주세요.</p>
        </FitSlideContent>
      </CeremonyFrame>
    )
  }

  return (
    <div className="flex h-full flex-col bg-black">
      <div className="min-h-0 flex-1">
        <iframe
          title={title}
          src={googleSlidesEmbedSrc(slides)}
          className="h-full w-full bg-white"
          allowFullScreen
        />
      </div>
    </div>
  )
}

function LessonSlide({ title, lines }: { title: string; lines: string[] }) {
  return (
    <CeremonyFrame card>
      <p className="slide-eyebrow text-amber-800">이번 주 말씀</p>
      <h1 className="slide-heading text-stone-900">{title}</h1>
      <SlideLines lines={lines} />
    </CeremonyFrame>
  )
}

function AnnouncementSlide({ lines }: { lines: string[] }) {
  return (
    <CeremonyFrame>
      <p className="slide-eyebrow text-amber-200">이번 주</p>
      <h1 className="slide-heading text-white">광 고</h1>
      <SlideLines lines={lines} />
    </CeremonyFrame>
  )
}

function ClosingSlide({ title, line }: { title: string; line: string }) {
  return (
    <CeremonyFrame>
      <h1 className="slide-display text-white">{title}</h1>
      <p className="slide-subtitle">{line}</p>
    </CeremonyFrame>
  )
}

function PreviewNote({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="slide-note">
      <FitSlideContent>
        <p className="slide-eyebrow text-white/65">{detail}</p>
        <h2 className="slide-display text-white">{title}</h2>
      </FitSlideContent>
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
        <div className="session-score-slide absolute inset-0 overflow-auto bg-background text-foreground">
          <GameTimeRevealPage presentation program={slide.program === 'tnt' ? Club.TNT : Club.SPARKS} />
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
  return <div className={preview ? 'session-slide absolute inset-0' : 'session-slide relative h-full'}>{content}</div>
}
