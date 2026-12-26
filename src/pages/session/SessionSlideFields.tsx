import type { ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import {
  googleSlidesFromInput,
  mediaSourceFromInput,
  praiseSongs,
  type SessionSlide,
} from './sessionPlan'

function linesToText(lines: string[]) {
  return lines.join('\n')
}

function textToLines(value: string) {
  const lines = value.split('\n')
  return lines.length > 0 ? lines : ['']
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="font-medium text-foreground">{label}</span>
      {children}
    </label>
  )
}

const textAreaClass =
  'flex min-h-28 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'

export function SlideFields({
  slide,
  onChange,
  onReloadSlides,
}: {
  slide: SessionSlide
  onChange: (slide: SessionSlide) => void
  onReloadSlides?: () => void
}) {
  const labelField = (
    <Field label="순서에 보일 이름">
      <Input value={slide.label} onChange={(event) => onChange({ ...slide, label: event.target.value })} />
    </Field>
  )

  switch (slide.kind) {
    case 'welcome':
      return (
        <div className="space-y-4">
          {labelField}
          <Field label="제목">
            <Input value={slide.title} onChange={(event) => onChange({ ...slide, title: event.target.value })} />
          </Field>
        </div>
      )
    case 'title':
      return (
        <div className="space-y-4">
          {labelField}
          <Field label="제목">
            <Input value={slide.title} onChange={(event) => onChange({ ...slide, title: event.target.value })} />
          </Field>
          <Field label="부제">
            <Input
              value={slide.subtitle ?? ''}
              onChange={(event) => onChange({ ...slide, subtitle: event.target.value })}
            />
          </Field>
        </div>
      )
    case 'pledge':
      return (
        <div className="space-y-4">
          {labelField}
          <Field label="제목">
            <Input value={slide.title} onChange={(event) => onChange({ ...slide, title: event.target.value })} />
          </Field>
          <Field label="내용 (한 줄에 한 문장)">
            <textarea
              className={textAreaClass}
              value={linesToText(slide.lines)}
              onChange={(event) => onChange({ ...slide, lines: textToLines(event.target.value) })}
            />
          </Field>
        </div>
      )
    case 'prayer':
      return (
        <div className="space-y-4">
          {labelField}
          <Field label="인도자">
            <Input value={slide.leader} onChange={(event) => onChange({ ...slide, leader: event.target.value })} />
          </Field>
        </div>
      )
    case 'media': {
      const knownSong = praiseSongs.find((song) => song.sourceId === slide.sourceId)
      const songChoice = slide.provider === 'youtube' && knownSong ? knownSong.sourceId : 'custom'
      return (
        <div className="space-y-4">
          {labelField}
          <Field label="화면에 보일 제목">
            <Input value={slide.title} onChange={(event) => onChange({ ...slide, title: event.target.value })} />
          </Field>
          <Field label="출처">
            <select
              className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={slide.provider}
              onChange={(event) => {
                const provider = event.target.value === 'drive' ? 'drive' : 'youtube'
                const firstSong = praiseSongs[0]
                onChange(
                  provider === 'youtube'
                    ? {
                        ...slide,
                        provider,
                        sourceId: firstSong.sourceId,
                        title: firstSong.title,
                        label: `찬양 · ${firstSong.title}`,
                      }
                    : { ...slide, provider, sourceId: '' },
                )
              }}
            >
              <option value="youtube">유튜브 찬양</option>
              <option value="drive">구글 드라이브</option>
            </select>
          </Field>
          {slide.provider === 'youtube' ? (
            <Field label="찬양">
              <select
                className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={songChoice}
                onChange={(event) => {
                  const sourceId = event.target.value
                  const song = praiseSongs.find((item) => item.sourceId === sourceId)
                  if (!song) {
                    onChange({ ...slide, provider: 'youtube', sourceId: '' })
                    return
                  }
                  onChange({
                    ...slide,
                    provider: 'youtube',
                    sourceId: song.sourceId,
                    title: song.title,
                    label: `찬양 · ${song.title}`,
                  })
                }}
              >
                {praiseSongs.map((song) => (
                  <option key={song.sourceId} value={song.sourceId}>
                    {song.title}
                  </option>
                ))}
                <option value="custom">직접 입력</option>
              </select>
            </Field>
          ) : null}
          {slide.provider === 'drive' || songChoice === 'custom' ? (
            <Field label={slide.provider === 'youtube' ? '유튜브 주소' : '드라이브 주소'}>
              <Input
                value={slide.sourceId}
                placeholder={slide.provider === 'youtube' ? 'https://youtu.be/…' : 'https://drive.google.com/file/d/…'}
                onChange={(event) => onChange({ ...slide, sourceId: event.target.value })}
                onBlur={(event) =>
                  onChange({
                    ...slide,
                    sourceId: mediaSourceFromInput(slide.provider, event.target.value),
                  })
                }
              />
            </Field>
          ) : null}
        </div>
      )
    }
    case 'sermon': {
      const slidesUrl = slide.slidesUrl ?? ''
      const slidesRef = googleSlidesFromInput(slidesUrl)
      return (
        <div className="space-y-4">
          {labelField}
          <Field label="제목">
            <Input value={slide.title} onChange={(event) => onChange({ ...slide, title: event.target.value })} />
          </Field>
          <Field label="구글 슬라이드 공유 주소">
            <Input
              value={slidesUrl}
              placeholder="https://docs.google.com/presentation/d/…/edit?usp=sharing"
              onChange={(event) => onChange({ ...slide, slidesUrl: event.target.value })}
            />
          </Field>
          <p className="text-sm text-muted-foreground">
            이 주소는 말씀 구간에만 쓰입니다. 찬양, 점수, 예식은 그대로입니다. 공유는 ‘링크가 있는 모든 사용자’가 볼 수 있어야 하고, 주소를 넣으면 뒤의 말씀 문장은 진행 화면에서 빠집니다.
          </p>
          {slidesRef?.mode === 'file' && onReloadSlides ? (
            <div>
              <Button type="button" variant="outline" size="sm" onClick={onReloadSlides}>
                슬라이드 새로 불러오기
              </Button>
            </div>
          ) : null}
          {slidesUrl.trim() && !slidesRef ? (
            <p className="text-sm text-red-600">구글 슬라이드 공유 주소가 아닙니다.</p>
          ) : null}
        </div>
      )
    }
    case 'lesson':
      return (
        <div className="space-y-4">
          {labelField}
          <Field label="말씀 제목">
            <Input value={slide.title} onChange={(event) => onChange({ ...slide, title: event.target.value })} />
          </Field>
          <Field label="내용 (한 줄에 한 문장)">
            <textarea
              className={textAreaClass}
              value={linesToText(slide.lines)}
              onChange={(event) => onChange({ ...slide, lines: textToLines(event.target.value) })}
            />
          </Field>
        </div>
      )
    case 'scores':
      return (
        <div className="space-y-4">
          {labelField}
          <Field label="제목">
            <Input value={slide.title} onChange={(event) => onChange({ ...slide, title: event.target.value })} />
          </Field>
          <Field label="프로그램">
            <select
              className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={slide.program}
              onChange={(event) =>
                onChange({ ...slide, program: event.target.value === 'tnt' ? 'tnt' : 'sparks' })
              }
            >
              <option value="sparks">SPARKS</option>
              <option value="tnt">T&T</option>
            </select>
          </Field>
        </div>
      )
    case 'announcement':
      return (
        <div className="space-y-4">
          {labelField}
          <Field label="광고 (한 줄에 하나)">
            <textarea
              className={textAreaClass}
              value={linesToText(slide.lines)}
              onChange={(event) => onChange({ ...slide, lines: textToLines(event.target.value) })}
            />
          </Field>
        </div>
      )
    case 'closing':
      return (
        <div className="space-y-4">
          {labelField}
          <Field label="제목">
            <Input value={slide.title} onChange={(event) => onChange({ ...slide, title: event.target.value })} />
          </Field>
          <Field label="한 줄">
            <Input value={slide.line} onChange={(event) => onChange({ ...slide, line: event.target.value })} />
          </Field>
        </div>
      )
  }
}

