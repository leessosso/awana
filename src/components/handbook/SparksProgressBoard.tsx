import { useRef, useState } from 'react'
import { Calendar, CheckCircle, Lock } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import {
  JewelType,
  type JewelSection,
  type SparksProgressDraft,
  type SparksProgressWrite,
} from '../../models/SparksHandbookProgress'
import type { JewelSectionProgress, SparksHandbook } from '../../models/SparksHandbookProgress'
import { generateJewelSections, sectionToString } from '../../constants/sparksHandbooks'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { useAuthStore } from '../../store/authStore'
import { koreanDateKey } from '../../utils/date'
import {
  canEditSaturdayRecord,
  canEditSaturdayRecordNow,
} from '../../utils/saturdayRecordLock'
import { SaturdayRecordLockNotice } from '../attendance/SaturdayRecordLockNotice'
import {
  SPARKS_RANK_TOTAL,
  SPARKS_WORKBOOK_STEPS,
  SPARKS_WORKBOOK_TRACKS,
  countJewels,
  countRanks,
  countReviews,
  countWorkbooks,
  dateToIso,
  formatProgressMonthDay,
  isoToLocalDate,
  isFutureIso,
  jewelLockMessage,
  localTodayIso,
  reviewLockMessage,
  sparksReviewLabels,
  workbookLockMessage,
} from '../../lib/sparks/sparksProgressPlan'

interface SparksProgressBoardProps {
  studentId: string
  handbook: SparksHandbook
  records: JewelSectionProgress[]
  onComplete: (data: SparksProgressWrite) => Promise<void>
  onChangeDate: (progressId: string, completedDate: Date) => Promise<void>
  onRemove: (progressId: string) => Promise<void>
}

interface EditorState {
  title: string
  iso: string
  recordId?: string
  draft?: SparksProgressDraft
}

function findRecord(
  records: JewelSectionProgress[],
  match: (record: JewelSectionProgress) => boolean,
) {
  return records.find(match)
}

export function SparksProgressBoard({
  studentId,
  handbook,
  records,
  onComplete,
  onChangeDate,
  onRemove,
}: SparksProgressBoardProps) {
  const { user } = useAuthStore()
  const canEditToday = canEditSaturdayRecordNow(user)
  const canEditRecordDate = (completedDate: Date) =>
    canEditSaturdayRecord(user, koreanDateKey(completedDate))
  const bookRecords = records.filter((record) => record.handbook === handbook)
  const [editor, setEditor] = useState<EditorState | null>(null)
  const editorRecord = editor?.recordId
    ? records.find((record) => record.id === editor.recordId)
    : undefined
  const canSaveEditor = editor?.recordId
    ? Boolean(editorRecord && canEditRecordDate(editorRecord.completedDate))
    : canEditToday
  const [dateError, setDateError] = useState('')
  const pendingRef = useRef(new Set<string>())
  const [pendingKeys, setPendingKeys] = useState<ReadonlySet<string>>(new Set())
  const [lockNotice, setLockNotice] = useState('')

  const jewelLock = jewelLockMessage(bookRecords, handbook)
  const reviewLock = reviewLockMessage(bookRecords, handbook)
  const workbookLock = workbookLockMessage(bookRecords, handbook)
  const ranksDone = countRanks(bookRecords, handbook)
  const jewelsDone = countJewels(bookRecords, handbook)
  const legacyOpen = jewelsDone > 0 && ranksDone === 0

  const run = async (
    key: string,
    action: () => Promise<void>,
    success: string,
  ) => {
    if (pendingRef.current.has(key)) return
    pendingRef.current.add(key)
    setPendingKeys(new Set(pendingRef.current))
    try {
      await action()
      notifySuccess(success)
    } catch (error) {
      notifyError(errorText(error, '진도를 저장하지 못했습니다.'))
    } finally {
      pendingRef.current.delete(key)
      setPendingKeys(new Set(pendingRef.current))
    }
  }

  const completeToday = (key: string, draft: SparksProgressDraft) => {
    if (!canEditToday) return
    void run(
      key,
      () => onComplete({ ...draft, completedDate: new Date() }),
      '진도를 완료했습니다.',
    )
  }

  const openEditor = (state: EditorState) => {
    setDateError('')
    setEditor(state)
  }

  const saveEditor = async () => {
    if (!editor || !editor.iso || !canSaveEditor) return
    if (!canEditSaturdayRecord(user, editor.iso)) {
      setDateError('한국 시간 토요일 당일 날짜만 기록할 수 있습니다.')
      notifyError('한국 시간 토요일 당일 날짜만 기록할 수 있습니다.')
      return
    }
    if (isFutureIso(editor.iso)) {
      setDateError('오늘 이후 날짜는 기록할 수 없습니다.')
      notifyError('오늘 이후 날짜는 기록할 수 없습니다.')
      return
    }
    const current = editor
    const date = isoToLocalDate(current.iso)
    setEditor(null)
    await run(
      'editor',
      async () => {
        try {
          if (current.recordId) {
            await onChangeDate(current.recordId, date)
          } else if (current.draft) {
            await onComplete({ ...current.draft, completedDate: date })
          }
        } catch (error) {
          setDateError(errorText(error, '날짜를 저장하지 못했습니다.'))
          setEditor(current)
          throw error
        }
      },
      current.recordId ? '날짜를 수정했습니다.' : '진도를 완료했습니다.',
    )
  }

  const removeCurrent = async () => {
    if (!editor?.recordId || !canSaveEditor) return
    const current = editor
    setEditor(null)
    await run(
      'editor',
      async () => {
        try {
          await onRemove(current.recordId || '')
        } catch (error) {
          setDateError(errorText(error, '완료를 취소하지 못했습니다.'))
          setEditor(current)
          throw error
        }
      },
      '완료를 취소했습니다.',
    )
  }

  return (
    <div className="space-y-6">
      <SaturdayRecordLockNotice locked={!canEditToday} />
      <p className="text-sm text-muted-foreground">
        칸을 누르면 오늘 날짜로 완료됩니다. 달력으로 지난 날짜를 고치거나, 완료한 칸을 다시 눌러 날짜를 바꿀 수 있습니다.
        {legacyOpen
          ? ' 이 권은 이미 보석 기록이 있어 승급이 없어도 보석이 열려 있습니다.'
          : ' 이 권은 승급 8칸 다음 보석, 보석 다음 복습, 복습 다음 워크북 순서입니다.'}
      </p>
      {lockNotice ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {lockNotice}
        </p>
      ) : null}

      <section className="space-y-2">
        <h3 className="text-base font-medium">승급 {ranksDone}/{SPARKS_RANK_TOTAL}</h3>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {Array.from({ length: SPARKS_RANK_TOTAL }, (_, index) => {
            const rankIndex = index + 1
            const record = findRecord(
              bookRecords,
              (item) => item.kind === 'rank' && item.rankIndex === rankIndex,
            )
            const draft = { studentId, handbook, kind: 'rank' as const, rankIndex }
            return (
              <ProgressCell
                key={rankIndex}
                label={`승급 ${rankIndex}`}
                dateLabel={record ? formatProgressMonthDay(record.completedDate) : ''}
                pending={pendingKeys.has(`rank-${rankIndex}`)}
                readOnly={
                  record ? !canEditRecordDate(record.completedDate) : !canEditToday
                }
                onPress={() => {
                  if (record) {
                    openEditor({
                      title: `승급 ${rankIndex}`,
                      iso: dateToIso(record.completedDate),
                      recordId: record.id,
                    })
                    return
                  }
                  completeToday(`rank-${rankIndex}`, draft)
                }}
                onPickDate={() =>
                  openEditor({
                    title: `승급 ${rankIndex}`,
                    iso: record ? dateToIso(record.completedDate) : localTodayIso(),
                    recordId: record?.id,
                    draft: record ? undefined : draft,
                  })
                }
              />
            )
          })}
        </div>
      </section>

      <JewelBlock
        title="빨강 보석"
        tone="red"
        jewelType={JewelType.RED}
        lockedMessage={jewelLock}
        records={bookRecords}
        pendingKeys={pendingKeys}
        onLocked={setLockNotice}
        onCompleteToday={(section) =>
          completeToday(`red-${section.major}-${section.minor}`, {
            studentId,
            handbook,
            kind: 'jewel',
            jewelType: JewelType.RED,
            section,
          })
        }
        onEdit={(section, record) =>
          openEditor({
            title: `빨강 ${sectionToString(section)}`,
            iso: record ? dateToIso(record.completedDate) : localTodayIso(),
            recordId: record?.id,
            draft: record
              ? undefined
              : {
                  studentId,
                  handbook,
                  kind: 'jewel',
                  jewelType: JewelType.RED,
                  section,
                },
          })
        }
        canEditToday={canEditToday}
        canEditRecordDate={canEditRecordDate}
      />
      <JewelBlock
        title="초록 보석"
        tone="green"
        jewelType={JewelType.GREEN}
        lockedMessage={jewelLock}
        records={bookRecords}
        pendingKeys={pendingKeys}
        onLocked={setLockNotice}
        onCompleteToday={(section) =>
          completeToday(`green-${section.major}-${section.minor}`, {
            studentId,
            handbook,
            kind: 'jewel',
            jewelType: JewelType.GREEN,
            section,
          })
        }
        onEdit={(section, record) =>
          openEditor({
            title: `초록 ${sectionToString(section)}`,
            iso: record ? dateToIso(record.completedDate) : localTodayIso(),
            recordId: record?.id,
            draft: record
              ? undefined
              : {
                  studentId,
                  handbook,
                  kind: 'jewel',
                  jewelType: JewelType.GREEN,
                  section,
                },
          })
        }
        canEditToday={canEditToday}
        canEditRecordDate={canEditRecordDate}
      />

      <section className="space-y-2">
        <h3 className="text-base font-medium">
          복습 {countReviews(bookRecords, handbook)}/{sparksReviewLabels(handbook).length}
        </h3>
        {reviewLock ? <LockNote message={reviewLock} /> : null}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
          {sparksReviewLabels(handbook).map((label, index) => {
            const reviewIndex = index + 1
            const record = findRecord(
              bookRecords,
              (item) => item.kind === 'review' && item.reviewIndex === reviewIndex,
            )
            const draft = { studentId, handbook, kind: 'review' as const, reviewIndex }
            return (
              <ProgressCell
                key={`${label}-${reviewIndex}`}
                label={label}
                dateLabel={record ? formatProgressMonthDay(record.completedDate) : ''}
                locked={!!reviewLock}
                readOnly={
                  record ? !canEditRecordDate(record.completedDate) : !canEditToday
                }
                pending={pendingKeys.has(`review-${reviewIndex}`)}
                onPress={() => {
                  if (reviewLock) {
                    setLockNotice(reviewLock)
                    return
                  }
                  if (record) {
                    openEditor({
                      title: `복습 ${label}`,
                      iso: dateToIso(record.completedDate),
                      recordId: record.id,
                    })
                    return
                  }
                  completeToday(`review-${reviewIndex}`, draft)
                }}
                onPickDate={() => {
                  if (reviewLock) {
                    setLockNotice(reviewLock)
                    return
                  }
                  openEditor({
                    title: `복습 ${label}`,
                    iso: record ? dateToIso(record.completedDate) : localTodayIso(),
                    recordId: record?.id,
                    draft: record ? undefined : draft,
                  })
                }}
              />
            )
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          복습의 승급 칸은 위쪽 승급 1~8과 다른 칸입니다. 카드에 인쇄된 이름 그대로입니다.
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-base font-medium">
          워크북 {countWorkbooks(bookRecords, handbook)}/
          {SPARKS_WORKBOOK_TRACKS.length * SPARKS_WORKBOOK_STEPS}
        </h3>
        {workbookLock ? <LockNote message={workbookLock} /> : null}
        {SPARKS_WORKBOOK_TRACKS.map((track) => (
          <div key={track.id} className="space-y-2">
            <h4 className="text-sm font-medium">{track.label}</h4>
            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: SPARKS_WORKBOOK_STEPS }, (_, index) => {
                const workbookIndex = index + 1
                const record = findRecord(
                  bookRecords,
                  (item) =>
                    item.kind === 'workbook' &&
                    item.workbookTrack === track.id &&
                    item.workbookIndex === workbookIndex,
                )
                const draft = {
                  studentId,
                  handbook,
                  kind: 'workbook' as const,
                  workbookTrack: track.id,
                  workbookIndex,
                }
                return (
                  <ProgressCell
                    key={`${track.id}-${workbookIndex}`}
                    label={String(workbookIndex)}
                    dateLabel={record ? formatProgressMonthDay(record.completedDate) : ''}
                    locked={!!workbookLock}
                    readOnly={
                      record
                        ? !canEditRecordDate(record.completedDate)
                        : !canEditToday
                    }
                    pending={pendingKeys.has(`${track.id}-${workbookIndex}`)}
                    onPress={() => {
                      if (workbookLock) {
                        setLockNotice(workbookLock)
                        return
                      }
                      if (record) {
                        openEditor({
                          title: `${track.label} ${workbookIndex}`,
                          iso: dateToIso(record.completedDate),
                          recordId: record.id,
                        })
                        return
                      }
                      completeToday(`${track.id}-${workbookIndex}`, draft)
                    }}
                    onPickDate={() => {
                      if (workbookLock) {
                        setLockNotice(workbookLock)
                        return
                      }
                      openEditor({
                        title: `${track.label} ${workbookIndex}`,
                        iso: record ? dateToIso(record.completedDate) : localTodayIso(),
                        recordId: record?.id,
                        draft: record ? undefined : draft,
                      })
                    }}
                  />
                )
              })}
            </div>
          </div>
        ))}
      </section>

      <Dialog open={!!editor} onOpenChange={(open) => !open && setEditor(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editor?.title}</DialogTitle>
            <DialogDescription>확인한 날짜입니다. 오늘보다 뒤는 고를 수 없습니다.</DialogDescription>
          </DialogHeader>
          <SaturdayRecordLockNotice locked={!canSaveEditor} />
          <Input
            type="date"
            max={localTodayIso()}
            value={editor?.iso || ''}
            disabled={!canSaveEditor}
            onChange={(event) => {
              const value = event.target.value
              if (value && isFutureIso(value)) {
                setDateError('오늘 이후 날짜는 기록할 수 없습니다.')
                return
              }
              setDateError('')
              setEditor((current) => (current ? { ...current, iso: value } : current))
            }}
          />
          {dateError ? <p className="text-sm text-destructive">{dateError}</p> : null}
          <div className="flex flex-wrap justify-end gap-2">
            {editor?.recordId ? (
              <Button variant="destructive" size="sm" onClick={() => void removeCurrent()} disabled={pendingKeys.has('editor') || !canSaveEditor}>
                완료 취소
              </Button>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => setEditor(null)}>
              닫기
            </Button>
            <Button size="sm" onClick={() => void saveEditor()} disabled={pendingKeys.has('editor') || !editor?.iso || !canSaveEditor}>
              날짜 저장
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function LockNote({ message }: { message: string }) {
  return (
    <p className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <Lock className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </p>
  )
}

function JewelBlock({
  title,
  tone,
  jewelType,
  lockedMessage,
  records,
  pendingKeys,
  onLocked,
  onCompleteToday,
  onEdit,
  canEditToday,
  canEditRecordDate,
}: {
  title: string
  tone: 'red' | 'green'
  jewelType: JewelType
  lockedMessage: string | null
  records: JewelSectionProgress[]
  pendingKeys: ReadonlySet<string>
  onLocked: (message: string) => void
  onCompleteToday: (section: JewelSection) => void
  onEdit: (section: JewelSection, record: JewelSectionProgress | undefined) => void
  canEditToday: boolean
  canEditRecordDate: (completedDate: Date) => boolean
}) {
  const done = records.filter(
    (record) => record.kind === 'jewel' && record.jewelType === jewelType && record.section,
  ).length
  return (
    <section className="space-y-2">
      <h3 className={`text-base font-medium ${tone === 'red' ? 'text-red-600' : 'text-green-700'}`}>
        {title} {done}/16
      </h3>
      {lockedMessage ? <LockNote message={lockedMessage} /> : null}
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {generateJewelSections().map((section) => {
          const record = records.find(
            (item) =>
              item.kind === 'jewel' &&
              item.jewelType === jewelType &&
              item.section?.major === section.major &&
              item.section?.minor === section.minor,
          )
          const key = `${jewelType}-${section.major}-${section.minor}`
          return (
            <ProgressCell
              key={key}
              label={sectionToString(section)}
              dateLabel={record ? formatProgressMonthDay(record.completedDate) : ''}
              locked={!!lockedMessage}
              readOnly={
                record ? !canEditRecordDate(record.completedDate) : !canEditToday
              }
              pending={pendingKeys.has(key)}
              onPress={() => {
                if (lockedMessage) {
                  onLocked(lockedMessage)
                  return
                }
                if (record) {
                  onEdit(section, record)
                  return
                }
                onCompleteToday(section)
              }}
              onPickDate={() => {
                if (lockedMessage) {
                  onLocked(lockedMessage)
                  return
                }
                onEdit(section, record)
              }}
            />
          )
        })}
      </div>
    </section>
  )
}

function ProgressCell({
  label,
  dateLabel,
  locked,
  readOnly,
  pending,
  onPress,
  onPickDate,
}: {
  label: string
  dateLabel: string
  locked?: boolean
  readOnly?: boolean
  pending?: boolean
  onPress: () => void
  onPickDate: () => void
}) {
  return (
    <div
      className={`flex min-h-12 items-stretch overflow-hidden rounded-md border ${
        dateLabel
          ? 'border-green-600 bg-green-50'
          : locked
            ? 'border-amber-200 bg-muted text-muted-foreground'
            : 'border-border bg-card'
      } ${pending ? 'opacity-60' : ''}`}
    >
      <button
        type="button"
        className="flex min-w-0 flex-1 flex-col items-center justify-center px-1 py-1 text-center"
        onClick={onPress}
        disabled={pending || Boolean(readOnly && !dateLabel)}
      >
        <span className="text-xs font-medium leading-tight">{label}</span>
        {dateLabel ? (
          <span className="mt-0.5 flex items-center gap-0.5 text-[11px] text-green-700">
            <CheckCircle className="h-3 w-3" />
            {dateLabel}
          </span>
        ) : locked ? (
          <Lock className="mt-0.5 h-3 w-3" />
        ) : null}
      </button>
      {locked || readOnly ? null : (
        <button
          type="button"
          className="flex w-8 items-center justify-center border-l"
          aria-label={`${label} 날짜 선택`}
          onClick={onPickDate}
          disabled={pending}
        >
          <Calendar className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
