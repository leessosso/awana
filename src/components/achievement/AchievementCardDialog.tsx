import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Download } from 'lucide-react'
import { Club } from '../../constants'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import type { Student, StudentFormData, ParentRelation, SparksAgeBand } from '../../models/Student'
import type { JewelSectionProgress } from '../../models/SparksHandbookProgress'
import type { Attendance } from '../../models/Attendance'
import { useStudentStore } from '../../store/studentStore'
import { useAuthStore } from '../../store/authStore'
import { isChurchManager } from '../../utils/permissions'
import { koreanDateKey } from '../../utils/date'
import {
  canChangeSaturdayMark,
  canEditSaturdayRecordNow,
} from '../../utils/saturdayRecordLock'
import { SaturdayRecordLockNotice } from '../attendance/SaturdayRecordLockNotice'
import * as attendanceService from '../../services/attendanceService'
import * as sparksHandbookService from '../../services/sparksHandbookService'
import * as userService from '../../services/userService'
import { downloadPdf } from '../../lib/pdf/pdfDrawing'
import { errorText, notifyError, notifyQuiet, notifySuccess } from '../../lib/notify'
import { getPrivateProfile } from '../../services/studentPrivateService'
import {
  createSparksAchievementCardFilename,
  generateSparksAchievementCardPdf,
} from '../../lib/pdf/generateSparksAchievementCardPdf'
import {
  createTntAchievementCardFilename,
  generateTntAchievementCardPdf,
} from '../../lib/pdf/generateTntAchievementCardPdf'
import type { TntYearMap } from '../../lib/pdf/fillTntAchievementCard'
import { sparksManualFields } from '../../lib/pdf/sparksAchievementCardLayout'
import {
  TNT_BOOKS,
  tntAwardKey,
  tntStartKey,
  tntYearKey,
  type TntBookId,
  type TntTrack,
} from '../../lib/pdf/achievementMarks'
import { TntSectionGrid } from './TntSectionGrid'

interface AchievementCardDialogProps {
  student: Student
  open: boolean
  onOpenChange: (open: boolean) => void
}

function dateInputValue(date?: Date) {
  if (!date) return ''
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function todayInputValue() {
  return koreanDateKey()
}

export function AchievementCardDialog({
  student,
  open,
  onOpenChange,
}: AchievementCardDialogProps) {
  const { students, updateStudent, setAchievementMark } = useStudentStore()
  const user = useAuthStore((state) => state.user)
  const canEditProfile = isChurchManager(user)
  const canEditMarksToday = canEditSaturdayRecordNow(user)
  const liveStudent = students.find((item) => item.id === student.id) || student
  const marks = liveStudent.achievementMarks || {}
  const isSparks = liveStudent.club === Club.SPARKS
  const studentRef = useRef(liveStudent)
  studentRef.current = liveStudent
  const isTnt = liveStudent.club === Club.TNT

  const [profile, setProfile] = useState<Partial<StudentFormData>>({})
  const [teacherName, setTeacherName] = useState('')
  const [progress, setProgress] = useState<JewelSectionProgress[]>([])
  const [attendance, setAttendance] = useState<Attendance[]>([])
  const [stampDate, setStampDate] = useState(todayInputValue())
  const [book, setBook] = useState<TntBookId>('adventure_1')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    const current = studentRef.current
    setProfile({
      churchName: current.churchName || '',
      postalCode: current.postalCode || '',
      parentRelation: current.parentRelation,
      email: current.email || '',
      homePhone: current.homePhone || '',
      studentPhone: current.studentPhone || '',
      referrer: current.referrer || '',
      futureHope: current.futureHope || '',
      clubRegisteredDate: current.clubRegisteredDate,
      sparksAgeBand: current.sparksAgeBand || (current.club === Club.SPARKS ? 'grade1' : undefined),
      parentName: current.parentName || '',
      parentPhone: current.parentPhone || '',
      address: current.address || '',
    })
    setStampDate(todayInputValue())
    setError('')

    let cancelled = false
    const load = async () => {
      try {
        const [records, teachers, sections, privateProfile] = await Promise.all([
          attendanceService.getAttendanceByStudent(current.id),
          userService.getTeachers(),
          current.club === Club.SPARKS
            ? sparksHandbookService.getStudentProgress(current.id)
            : Promise.resolve([]),
          getPrivateProfile(current.id).catch(() => null),
        ])
        if (cancelled) return
        if (privateProfile?.address) {
          setProfile((prev) => ({ ...prev, address: privateProfile.address || '' }))
        }
        setAttendance(records)
        setProgress(sections)
        const teacher = teachers.find((item) => item.uid === current.assignedTeacherId)
        setTeacherName(teacher?.displayName || '')
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : '기록을 불러오지 못했습니다.')
        }
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [open, liveStudent.id])

  const manualGroups = useMemo(() => {
    const groups = new Map<string, typeof sparksManualFields>()
    sparksManualFields.forEach((field) => {
      if (
        field.group.endsWith('승급') ||
        field.group.endsWith('복습') ||
        field.group.endsWith('워크북')
      ) {
        return
      }
      const list = groups.get(field.group) || []
      list.push(field)
      groups.set(field.group, list)
    })
    return Array.from(groups.entries())
  }, [])

  const saveProfile = async () => {
    await updateStudent(liveStudent.id, {
      churchName: profile.churchName || '',
      postalCode: profile.postalCode || '',
      parentRelation: profile.parentRelation,
      email: profile.email || '',
      homePhone: profile.homePhone || '',
      studentPhone: profile.studentPhone || '',
      referrer: profile.referrer || '',
      futureHope: profile.futureHope || '',
      clubRegisteredDate: profile.clubRegisteredDate,
      sparksAgeBand: profile.sparksAgeBand,
      parentName: profile.parentName || '',
      parentPhone: profile.parentPhone || '',
      address: profile.address || '',
    })
  }

  const handleDownload = async () => {
    setSaving(true)
    setError('')
    try {
      if (canEditProfile) await saveProfile()
      const saved = {
        ...liveStudent,
        ...profile,
        churchName: profile.churchName || undefined,
        parentName: profile.parentName || undefined,
        parentPhone: profile.parentPhone || undefined,
        address: profile.address || undefined,
      }
      if (isSparks) {
        const bytes = await generateSparksAchievementCardPdf({
          student: saved,
          progress,
          attendance,
          teacherName,
          ageBand: profile.sparksAgeBand,
        })
        downloadPdf(bytes, createSparksAchievementCardFilename(saved.name))
      } else if (isTnt) {
        const years = Object.fromEntries(
          TNT_BOOKS.map((item) => {
            const raw = marks[tntYearKey(item.id)]
            const year = raw ? Number(raw) : undefined
            return [item.id, year && !Number.isNaN(year) ? year : undefined]
          }),
        ) as TntYearMap
        const bytes = await generateTntAchievementCardPdf({
          student: saved,
          attendance,
          years,
        })
        downloadPdf(bytes, createTntAchievementCardFilename(saved.name))
      }
      notifySuccess('카드 항목을 저장하고 PDF를 내려받았습니다.')
    } catch (downloadError) {
      const message = errorText(downloadError, 'PDF 생성에 실패했습니다.')
      setError(message)
      notifyError(message)
    } finally {
      setSaving(false)
    }
  }

  const setMark = (key: string, value: string | null) => {
    if (!canChangeSaturdayMark(user, marks[key], value)) return
    void setAchievementMark(liveStudent.id, key, value)
      .then(() => {
        notifyQuiet('카드 항목을 저장했습니다.')
      })
      .catch((markError: unknown) => {
        const message = errorText(markError, '칸을 저장하지 못했습니다.')
        setError(message)
        notifyError(message)
      })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{liveStudent.name} 학생의 성취기록카드</DialogTitle>
          <DialogDescription>
            {liveStudent.name} 학생의 기록으로 채워진 성취기록카드입니다. 이름, 출석, 핸드북 통과일은 저장된 내용이 들어가고, 입단·담당교사·출석상이나 출석 연도·상처럼 직접 적는 칸도 이 학생 카드에 함께 인쇄됩니다.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <fieldset
            disabled={!canEditProfile}
            className="grid min-w-0 gap-3 border-0 p-0 sm:grid-cols-2"
          >
            <Field label="출석교회">
              <Input
                value={profile.churchName || ''}
                placeholder="비우면 등촌교회"
                onChange={(event) =>
                  setProfile((prev) => ({ ...prev, churchName: event.target.value }))
                }
              />
            </Field>
            <Field label="우편번호">
              <Input
                value={profile.postalCode || ''}
                onChange={(event) =>
                  setProfile((prev) => ({ ...prev, postalCode: event.target.value }))
                }
              />
            </Field>
            <Field label="주소">
              <Input
                value={profile.address || ''}
                onChange={(event) =>
                  setProfile((prev) => ({ ...prev, address: event.target.value }))
                }
              />
            </Field>
            <Field label="보호자">
              <div className="flex gap-2">
                <Select
                  value={profile.parentRelation || 'other'}
                  onValueChange={(value) =>
                    setProfile((prev) => ({
                      ...prev,
                      parentRelation: value as ParentRelation,
                    }))
                  }
                >
                  <SelectTrigger className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="father">부</SelectItem>
                    <SelectItem value="mother">모</SelectItem>
                    <SelectItem value="other">기타</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  value={profile.parentName || ''}
                  placeholder="이름"
                  onChange={(event) =>
                    setProfile((prev) => ({ ...prev, parentName: event.target.value }))
                  }
                />
              </div>
            </Field>
            <Field label="집 전화">
              <Input
                value={profile.homePhone || ''}
                onChange={(event) =>
                  setProfile((prev) => ({ ...prev, homePhone: event.target.value }))
                }
              />
            </Field>
            <Field label="보호자 HP">
              <Input
                value={profile.parentPhone || ''}
                onChange={(event) =>
                  setProfile((prev) => ({ ...prev, parentPhone: event.target.value }))
                }
              />
            </Field>
            <Field label="본인 HP">
              <Input
                value={profile.studentPhone || ''}
                onChange={(event) =>
                  setProfile((prev) => ({ ...prev, studentPhone: event.target.value }))
                }
              />
            </Field>
            <Field label="이메일">
              <Input
                value={profile.email || ''}
                onChange={(event) =>
                  setProfile((prev) => ({ ...prev, email: event.target.value }))
                }
              />
            </Field>
            <Field label="클럽 등록일">
              <Input
                type="date"
                value={dateInputValue(profile.clubRegisteredDate)}
                onChange={(event) =>
                  setProfile((prev) => ({
                    ...prev,
                    clubRegisteredDate: event.target.value
                      ? new Date(event.target.value)
                      : undefined,
                  }))
                }
              />
            </Field>
            <Field label="인도자">
              <Input
                value={profile.referrer || ''}
                onChange={(event) =>
                  setProfile((prev) => ({ ...prev, referrer: event.target.value }))
                }
              />
            </Field>
            <Field label="장래 희망">
              <Input
                value={profile.futureHope || ''}
                onChange={(event) =>
                  setProfile((prev) => ({ ...prev, futureHope: event.target.value }))
                }
              />
            </Field>
            {isSparks && (
              <Field label="출석 칸">
                <Select
                  value={profile.sparksAgeBand || 'grade1'}
                  onValueChange={(value) =>
                    setProfile((prev) => ({
                      ...prev,
                      sparksAgeBand: value as SparksAgeBand,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="age7">7세</SelectItem>
                    <SelectItem value="grade1">1학년</SelectItem>
                    <SelectItem value="grade2">2학년</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            )}
          </fieldset>

          <SaturdayRecordLockNotice locked={!canEditMarksToday} />

          <p className="text-sm text-muted-foreground">
            담당 교사: {teacherName || '미배정'}
            {canEditProfile
              ? ''
              : ' 신상 칸은 관리자, 임원, 운영 선생님만 고칠 수 있습니다. 통과일과 카드 칸은 저장됩니다.'}
          </p>

          {isSparks && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                승급, 보석, 복습, 워크북 날짜는 핸드북 진도에서 가져옵니다. 진도에 없는 칸만 예전에 적어 둔 날짜를 카드에 남깁니다. 아래는 입단, 담당교사, 출석상처럼 진도가 아닌 칸입니다.
              </p>
              {manualGroups.map(([group, fields]) => (
                <details key={group} className="rounded-md border px-3 py-2">
                  <summary className="cursor-pointer text-sm font-medium">{group}</summary>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {fields.map((field) => (
                      <label key={field.key} className="space-y-1 text-xs">
                        <span className="block text-muted-foreground">{field.label}</span>
                        {field.key.includes('teacher') ? (
                          <Input
                            value={marks[field.key] || ''}
                            placeholder={teacherName}
                            disabled={!canEditMarksToday}
                            onChange={(event) => setMark(field.key, event.target.value || null)}
                          />
                        ) : (
                          <Input
                            type="date"
                            value={marks[field.key] || ''}
                            disabled={
                              !canChangeSaturdayMark(
                                user,
                                marks[field.key],
                                marks[field.key] || koreanDateKey(),
                              )
                            }
                            onChange={(event) => setMark(field.key, event.target.value || null)}
                          />
                        )}
                      </label>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          )}

          {isTnt && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {TNT_BOOKS.map((item) => (
                  <Field key={item.id} label={`${item.label} 출석 연도`}>
                    <Input
                      inputMode="numeric"
                      placeholder="예: 2026"
                      value={marks[tntYearKey(item.id)] || ''}
                      disabled={!canEditMarksToday}
                      onChange={(event) =>
                        setMark(tntYearKey(item.id), event.target.value.replace(/[^\d]/g, '') || null)
                      }
                    />
                  </Field>
                ))}
              </div>

              <Field label="통과일로 찍을 날짜">
                <Input
                  type="date"
                  value={stampDate}
                  disabled={!canEditMarksToday}
                  onChange={(event) => {
                    const next = event.target.value || todayInputValue()
                    if (!canEditProfile && next !== koreanDateKey()) return
                    setStampDate(next)
                  }}
                />
              </Field>

              <div className="flex flex-wrap gap-2">
                {TNT_BOOKS.map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    size="lg"
                    variant={book === item.id ? 'default' : 'outline'}
                    onClick={() => setBook(item.id)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>

              <StartZoneFields
                track={book.startsWith('challenge') ? 'challenge' : 'adventure'}
                marks={marks}
                onChange={setMark}
                canEditDate={(key) =>
                  canChangeSaturdayMark(
                    user,
                    marks[key],
                    marks[key] || koreanDateKey(),
                  )
                }
              />

              <AwardFields
                book={book}
                marks={marks}
                onChange={setMark}
                canEditMarksToday={canEditMarksToday}
                canEditDoneDate={canChangeSaturdayMark(
                  user,
                  marks[tntAwardKey(book, 'done')],
                  marks[tntAwardKey(book, 'done')] || koreanDateKey(),
                )}
              />

              <TntSectionGrid
                book={book}
                marks={marks}
                stampDate={stampDate}
                onToggle={setMark}
                canToggle={(key) =>
                  canChangeSaturdayMark(
                    user,
                    marks[key],
                    marks[key] ? null : stampDate,
                  )
                }
              />
            </div>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              닫기
            </Button>
            <Button type="button" size="lg" onClick={handleDownload} disabled={saving}>
              <Download className="mr-2 h-4 w-4" />
              {saving ? 'PDF 만드는 중...' : 'PDF로 내려받기'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  )
}

function StartZoneFields({
  track,
  marks,
  onChange,
  canEditDate,
}: {
  track: TntTrack
  marks: Record<string, string>
  onChange: (key: string, value: string | null) => void
  canEditDate: (key: string) => boolean
}) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">Start Zone</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Array.from({ length: 7 }, (_, index) => {
          const key = tntStartKey(track, index + 1)
          return (
            <label key={key} className="space-y-1 text-xs">
              <span>{index + 1}</span>
              <Input
                type="date"
                value={marks[key] || ''}
                disabled={!canEditDate(key)}
                onChange={(event) => onChange(key, event.target.value || null)}
              />
            </label>
          )
        })}
      </div>
    </div>
  )
}

function AwardFields({
  book,
  marks,
  onChange,
  canEditMarksToday,
  canEditDoneDate,
}: {
  book: TntBookId
  marks: Record<string, string>
  onChange: (key: string, value: string | null) => void
  canEditMarksToday: boolean
  canEditDoneDate: boolean
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-5 w-5"
          checked={marks[tntAwardKey(book, 'club')] === '1'}
          disabled={!canEditMarksToday}
          onChange={(event) =>
            onChange(tntAwardKey(book, 'club'), event.target.checked ? '1' : null)
          }
        />
        클럽 출석상
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-5 w-5"
          checked={marks[tntAwardKey(book, 'sunday')] === '1'}
          disabled={!canEditMarksToday}
          onChange={(event) =>
            onChange(tntAwardKey(book, 'sunday'), event.target.checked ? '1' : null)
          }
        />
        주일학교 출석상
      </label>
      <label className="space-y-1 text-sm">
        <span className="font-medium">핸드북 완성일</span>
        <Input
          type="date"
          value={marks[tntAwardKey(book, 'done')] || ''}
          disabled={!canEditDoneDate}
          onChange={(event) => onChange(tntAwardKey(book, 'done'), event.target.value || null)}
        />
      </label>
    </div>
  )
}
