import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { fetchSessionPlan, saveSessionPlan } from '../../services/sessionPlanService'
import {
  cloneDefaultSlides,
  createSlide,
  googleSlidesFromInput,
  mediaSourceFromInput,
  praiseSongs,
  slideKindLabels,
  type SessionSlide,
} from './sessionPlan'
import { notifyError, notifyQuiet, notifySuccess } from '../../lib/notify'

const addableKinds: SessionSlide['kind'][] = [
  'sermon',
  'lesson',
  'media',
  'title',
  'prayer',
  'announcement',
  'pledge',
  'scores',
  'closing',
]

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

function SlideFields({
  slide,
  onChange,
}: {
  slide: SessionSlide
  onChange: (slide: SessionSlide) => void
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
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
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
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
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
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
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

export default function SessionEditorPage() {
  const [slides, setSlides] = useState<SessionSlide[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [status, setStatus] = useState('순서를 불러오는 중')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let ignore = false
    fetchSessionPlan().then((loaded) => {
      if (ignore) return
      setSlides(loaded)
      setSelectedId(loaded[0]?.id ?? null)
      setStatus('말씀, 찬양, 광고를 고친 뒤 저장하면 모임 진행 화면에 반영됩니다.')
    })
    return () => {
      ignore = true
    }
  }, [])

  const selected = slides.find((slide) => slide.id === selectedId) ?? null
  const selectedIndex = slides.findIndex((slide) => slide.id === selectedId)

  const updateSelected = (next: SessionSlide) => {
    setSlides((current) => current.map((slide) => (slide.id === next.id ? next : slide)))
  }

  const move = (direction: -1 | 1) => {
    if (selectedIndex < 0) return
    const target = selectedIndex + direction
    if (target < 0 || target >= slides.length) return
    setSlides((current) => {
      const copy = current.slice()
      const [item] = copy.splice(selectedIndex, 1)
      copy.splice(target, 0, item)
      return copy
    })
    notifyQuiet('순서를 바꿨습니다. 저장해야 반영됩니다.')
  }

  const remove = () => {
    if (!selected) return
    const nextSlides = slides.filter((slide) => slide.id !== selected.id)
    setSlides(nextSlides)
    setSelectedId(nextSlides[Math.max(0, selectedIndex - 1)]?.id ?? null)
    notifyQuiet('순서를 뺐습니다. 저장해야 반영됩니다.')
  }

  const add = (kind: SessionSlide['kind']) => {
    const slide = createSlide(kind)
    const insertAt = selectedIndex < 0 ? slides.length : selectedIndex + 1
    setSlides((current) => {
      const copy = current.slice()
      copy.splice(insertAt, 0, slide)
      return copy
    })
    setSelectedId(slide.id)
    notifyQuiet('순서를 추가했습니다. 저장해야 반영됩니다.')
  }

  const save = async () => {
    setSaving(true)
    try {
      const normalized = slides.map((slide) =>
        slide.kind === 'media'
          ? { ...slide, sourceId: mediaSourceFromInput(slide.provider, slide.sourceId) }
          : slide,
      )
      setSlides(normalized)
      const where = await saveSessionPlan(normalized)
      if (where === 'shared') {
        setStatus('저장했습니다. 모임 진행 화면에도 같은 순서가 보입니다.')
        notifySuccess('모임 순서를 저장했습니다.')
      } else {
        setStatus('이 브라우저에 저장했습니다. 다른 기기와 맞추려면 저장이 서버에 올라가야 합니다.')
        notifyError('이 브라우저에만 저장했습니다. 다른 기기에는 보이지 않습니다.')
      }
    } catch {
      setStatus('이 브라우저에 저장했습니다. 다른 기기와 맞추려면 Firebase 규칙 배포가 필요합니다.')
      notifyError('모임 순서를 서버에 저장하지 못했습니다.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 py-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">모임 순서</h1>
          <p className="mt-1 text-sm text-muted-foreground">{status}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to="/session">진행 화면</Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const restored = cloneDefaultSlides()
              setSlides(restored)
              setSelectedId(restored[0]?.id ?? null)
              setStatus('기본 순서로 되돌렸습니다. 저장해야 진행 화면에도 적용됩니다.')
              notifyQuiet('기본 순서로 되돌렸습니다. 저장해야 반영됩니다.')
            }}
          >
            기본 순서
          </Button>
          <Button onClick={save} disabled={saving || slides.length === 0}>
            {saving ? '저장 중' : '저장'}
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-6 md:grid-cols-[18rem_1fr]">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {addableKinds.map((kind) => (
              <Button key={kind} variant="outline" size="sm" onClick={() => add(kind)}>
                {slideKindLabels[kind]} 추가
              </Button>
            ))}
          </div>
          <ol className="max-h-80 space-y-1 overflow-y-auto rounded-xl border p-2 md:max-h-[70vh]">
            {slides.map((slide, index) => (
              <li key={slide.id}>
                <button
                  type="button"
                  className={`w-full rounded-md px-3 py-2 text-left text-sm ${
                    slide.id === selectedId ? 'bg-muted text-foreground' : 'hover:bg-muted/60'
                  }`}
                  onClick={() => setSelectedId(slide.id)}
                >
                  <span className="text-muted-foreground">{index + 1}. </span>
                  {slide.label || '이름 없음'}
                  <span className="ml-2 text-xs text-muted-foreground">{slideKindLabels[slide.kind]}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        {selected ? (
          <div className="space-y-4 rounded-xl border p-4">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => move(-1)} disabled={selectedIndex <= 0}>
                위로
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => move(1)}
                disabled={selectedIndex < 0 || selectedIndex >= slides.length - 1}
              >
                아래로
              </Button>
              <Button variant="outline" size="sm" onClick={remove}>
                삭제
              </Button>
            </div>
            <SlideFields slide={selected} onChange={updateSelected} />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">왼쪽에서 슬라이드를 고르거나 추가하세요.</p>
        )}
      </div>
    </div>
  )
}
