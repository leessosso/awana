import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Calendar, Search } from 'lucide-react'
import { useMobile } from '../../hooks/useMobile'
import { useAuthStore } from '../../store/authStore'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Card, CardContent } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { SemesterSelect } from '../../components/attendance/SemesterSelect'
import { SemesterManageDialog } from '../../components/attendance/SemesterManageDialog'
import { captionClass } from '../../components/ui/typeScale'
import { getTeachers } from '../../services/userService'
import { listSemesters } from '../../services/semesterService'
import {
  deleteTeacherAttendance,
  listTeacherAttendance,
  saveTeacherAttendance,
} from '../../services/teacherAttendanceService'
import {
  TeacherAttendanceStatus,
  teacherAttendanceLabel,
  type TeacherAttendance,
} from '../../models/TeacherAttendance'
import type { Semester } from '../../models/Semester'
import type { User } from '../../models/User'
import { getPositionLabel } from '../../constants/teacherPositions'
import { getOfficerPositionLabel } from '../../constants/officerPositions'
import {
  getTeacherProgramLabel,
  getTeacherTeamLabel,
} from '../../constants/teacherAssignment'
import {
  canManageSemesters,
  canManageTeacherAttendance,
  canReadTeacherAttendance,
} from '../../utils/permissions'
import {
  formatAttendanceRate,
  pickCurrentSemester,
  teacherSemesterAttendance,
  uniqueMeetingDates,
} from '../../utils/attendanceRate'
import { koreanDateKey } from '../../utils/date'
import { errorText, notifyError, notifyQuiet } from '../../lib/notify'
import { ProfileAvatar } from '../../components/photos/ProfileAvatar'

function teacherAffiliation(teacher: User) {
  const parts = [
    teacher.position ? getPositionLabel(teacher.position) : '',
    getOfficerPositionLabel(teacher.officerPosition),
    teacher.program ? getTeacherProgramLabel(teacher.program) : '',
    teacher.team ? getTeacherTeamLabel(teacher.team) : '',
  ].filter(Boolean)
  return parts.join(' · ') || '소속 미지정'
}

export default function TeacherAttendancePage() {
  const isMobile = useMobile()
  const { user } = useAuthStore()
  const [searchParams, setSearchParams] = useSearchParams()
  const canRead = canReadTeacherAttendance(user)
  const canWrite = canManageTeacherAttendance(user)
  const canManageSemester = canManageSemesters(user)

  const [teachers, setTeachers] = useState<User[]>([])
  const [records, setRecords] = useState<TeacherAttendance[]>([])
  const [semesters, setSemesters] = useState<Semester[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [semesterDialogOpen, setSemesterDialogOpen] = useState(false)

  const selectedDate =
    searchParams.get('date') && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.get('date') || '')
      ? (searchParams.get('date') as string)
      : koreanDateKey()
  const currentSemester = pickCurrentSemester(semesters, koreanDateKey())
  const requestedSemester = searchParams.get('semester')
  const selectedSemesterId =
    requestedSemester === 'all'
      ? ''
      : requestedSemester || currentSemester?.id || ''
  const selectedSemester =
    semesters.find((semester) => semester.id === selectedSemesterId) || null

  const reload = async () => {
    const [teacherList, attendance, semesterList] = await Promise.all([
      getTeachers(),
      listTeacherAttendance(),
      listSemesters(),
    ])
    setTeachers(teacherList)
    setRecords(attendance)
    setSemesters(semesterList)
    return semesterList
  }

  useEffect(() => {
    if (!user || !canRead) {
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    void reload()
      .then(() => {
        if (cancelled) return
      })
      .catch((error) => {
        if (!cancelled) {
          notifyError(errorText(error, '선생님 출석을 불러오지 못했습니다.'))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user, canRead])

  const dayRecords = useMemo(
    () => records.filter((record) => record.date === selectedDate),
    [records, selectedDate],
  )

  const visibleTeachers = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase()
    if (!keyword) return teachers
    return teachers.filter((teacher) => {
      const haystack = `${teacher.displayName} ${teacherAffiliation(teacher)}`.toLowerCase()
      return haystack.includes(keyword)
    })
  }, [teachers, searchTerm])

  const stats = useMemo(() => {
    const present = dayRecords.filter(
      (record) => record.status === TeacherAttendanceStatus.PRESENT,
    ).length
    const absent = dayRecords.filter(
      (record) => record.status === TeacherAttendanceStatus.ABSENT,
    ).length
    return { present, absent, total: teachers.length }
  }, [dayRecords, teachers.length])

  const handleCheck = async (
    teacher: User,
    status: TeacherAttendanceStatus,
  ) => {
    if (!user || !canWrite) return
    const existing = dayRecords.find((record) => record.teacherId === teacher.uid)
    try {
      if (existing?.status === status) {
        await deleteTeacherAttendance(selectedDate, teacher.uid)
        notifyQuiet(`${teacher.displayName} 출석 체크를 지웠습니다.`)
      } else {
        await saveTeacherAttendance(
          {
            teacherId: teacher.uid,
            teacherName: teacher.displayName,
            date: selectedDate,
            status,
          },
          user.uid,
          existing,
        )
        notifyQuiet(
          `${teacher.displayName} ${teacherAttendanceLabel(status)}을 저장했습니다.`,
        )
      }
      setRecords(await listTeacherAttendance())
    } catch (error) {
      notifyError(errorText(error, '선생님 출석을 저장하지 못했습니다.'))
    }
  }

  if (!canRead) {
    return (
      <p className="text-sm text-muted-foreground">
        선생님 출석은 활성 선생님만 볼 수 있습니다.
      </p>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SemesterSelect
          semesters={semesters}
          value={selectedSemesterId}
          canManage={canManageSemester}
          onManage={() => setSemesterDialogOpen(true)}
          onChange={(semesterId) => {
            const next = new URLSearchParams(searchParams)
            next.set('semester', semesterId || 'all')
            setSearchParams(next, { replace: true })
          }}
        />
        <Input
          type="date"
          value={selectedDate}
          onChange={(event) => {
            const next = new URLSearchParams(searchParams)
            next.set('date', event.target.value)
            setSearchParams(next, { replace: true })
          }}
          className="w-full sm:w-[180px]"
          style={{ colorScheme: 'light dark' }}
        />
      </div>

      {semesters.length === 0 ? (
        <p className={captionClass}>
          등록된 학기가 없어도 날짜별 선생님 출석 체크는 할 수 있습니다.
          {canManageSemester
            ? ' 학기 관리에서 기간을 추가하면 학기별 출석률을 볼 수 있습니다.'
            : ''}
        </p>
      ) : selectedSemester ? (
        <p className={captionClass}>
          {selectedSemester.name} · {selectedSemester.startDate} ~{' '}
          {selectedSemester.endDate} · 수업{' '}
          {uniqueMeetingDates(records, selectedSemester).length}회
        </p>
      ) : (
        <p className={captionClass}>
          전체 기간에서 날짜를 골라 선생님 출석을 확인합니다.
        </p>
      )}

      {!canWrite ? (
        <p className={captionClass}>
          선생님 출석 체크와 수정은 관리자급만 할 수 있습니다.
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="h-4 w-4" />
          <span>
            {new Date(`${selectedDate}T00:00:00.000Z`).toLocaleDateString(
              'ko-KR',
              { year: 'numeric', month: 'long', day: 'numeric' },
            )}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge
            variant="outline"
            className="bg-green-500/10 text-green-500 border-green-500"
          >
            출석: {stats.present}
          </Badge>
          <Badge
            variant="outline"
            className="bg-red-500/10 text-red-500 border-red-500"
          >
            결석: {stats.absent}
          </Badge>
          <Badge variant="outline">총원: {stats.total}</Badge>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="선생님 이름이나 소속으로 검색"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          className="w-full pl-10"
        />
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          불러오는 중...
        </p>
      ) : visibleTeachers.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {teachers.length === 0
            ? '활성 선생님이 없습니다.'
            : '검색 결과가 없습니다.'}
        </p>
      ) : isMobile ? (
        <div className="flex flex-col gap-4">
          {visibleTeachers.map((teacher) => {
            const record = dayRecords.find(
              (item) => item.teacherId === teacher.uid,
            )
            return (
              <Card key={teacher.uid}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <ProfileAvatar
                      kind="user"
                      id={teacher.uid}
                      name={teacher.displayName}
                    />
                    <div className="min-w-0">
                      <p className="font-semibold">{teacher.displayName}</p>
                      <p className={captionClass}>{teacherAffiliation(teacher)}</p>
                    </div>
                  </div>
                  <p className="text-sm">
                    {teacherAttendanceLabel(record?.status)}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        TeacherAttendanceStatus.PRESENT,
                        TeacherAttendanceStatus.ABSENT,
                      ] as const
                    ).map((status) => (
                      <Button
                        key={status}
                        type="button"
                        variant={
                          record?.status === status ? 'default' : 'outline'
                        }
                        disabled={!canWrite}
                        onClick={() => void handleCheck(teacher, status)}
                      >
                        {teacherAttendanceLabel(status)}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full divide-y divide-border text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">선생님</th>
                <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">소속</th>
                <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">상태</th>
                <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">바로 체크</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibleTeachers.map((teacher) => {
                const record = dayRecords.find(
                  (item) => item.teacherId === teacher.uid,
                )
                return (
                  <tr key={teacher.uid}>
                    <td className="whitespace-nowrap px-3 py-3 sm:px-4 font-medium">
                      <div className="flex items-center gap-2">
                        <ProfileAvatar
                          kind="user"
                          id={teacher.uid}
                          name={teacher.displayName}
                          className="h-8 w-8"
                        />
                        {teacher.displayName}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 sm:px-4">{teacherAffiliation(teacher)}</td>
                    <td className="whitespace-nowrap px-3 py-3 sm:px-4">
                      {teacherAttendanceLabel(record?.status)}
                    </td>
                    <td className="px-3 py-3 sm:px-4">
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            TeacherAttendanceStatus.PRESENT,
                            TeacherAttendanceStatus.ABSENT,
                          ] as const
                        ).map((status) => (
                          <Button
                            key={status}
                            type="button"
                            variant={
                              record?.status === status ? 'default' : 'outline'
                            }
                            disabled={!canWrite}
                            onClick={() => void handleCheck(teacher, status)}
                          >
                            {teacherAttendanceLabel(status)}
                          </Button>
                        ))}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedSemester && teachers.length > 0 ? (
        <div className="space-y-3">
          <h2 className="text-xl font-semibold">학기 출석률</h2>
          <p className={captionClass}>
            출석률은 선택한 학기 동안 선생님 출석 기록이 있는 수업 횟수를
            기준으로 계산합니다. 수업이 없으면 -로 표시합니다.
          </p>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full divide-y divide-border text-sm">
              <thead className="bg-muted">
                <tr>
                  <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">선생님</th>
                  <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">출석</th>
                  <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">결석</th>
                  <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">출석률</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {teachers.map((teacher) => {
                  const row = teacherSemesterAttendance(
                    teacher.uid,
                    records,
                    selectedSemester,
                  )
                  return (
                    <tr key={teacher.uid}>
                      <td className="whitespace-nowrap px-3 py-3 sm:px-4">{teacher.displayName}</td>
                      <td className="whitespace-nowrap px-3 py-3 sm:px-4 text-right">{row.present}</td>
                      <td className="whitespace-nowrap px-3 py-3 sm:px-4 text-right">{row.absent}</td>
                      <td className="whitespace-nowrap px-3 py-3 sm:px-4 text-right">
                        {formatAttendanceRate(row.rate)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {canManageSemester && user ? (
        <SemesterManageDialog
          open={semesterDialogOpen}
          onOpenChange={setSemesterDialogOpen}
          semesters={semesters}
          createdBy={user.uid}
          onChanged={async () => {
            await reload()
          }}
        />
      ) : null}
    </div>
  )
}
