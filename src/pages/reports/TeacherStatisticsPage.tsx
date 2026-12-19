import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle, Users } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'
import { SemesterSelect } from '../../components/attendance/SemesterSelect'
import { captionClass } from '../../components/ui/typeScale'
import { getTeachers } from '../../services/userService'
import { listSemesters } from '../../services/semesterService'
import { listTeacherAttendance } from '../../services/teacherAttendanceService'
import type { Semester } from '../../models/Semester'
import type { TeacherAttendance } from '../../models/TeacherAttendance'
import type { User } from '../../models/User'
import { getPositionLabel } from '../../constants/teacherPositions'
import { getOfficerPositionLabel } from '../../constants/officerPositions'
import { getTeacherProgramLabel } from '../../constants/teacherAssignment'
import {
  averageAttendanceRate,
  formatAttendanceRate,
  pickCurrentSemester,
  teacherSemesterAttendance,
  uniqueMeetingDates,
} from '../../utils/attendanceRate'
import { koreanDateKey } from '../../utils/date'
import { errorText, notifyError } from '../../lib/notify'

function StatCard({
  title,
  value,
  subtitle,
  icon,
}: {
  title: string
  value: string | number
  subtitle?: string
  icon: React.ReactNode
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="mb-1 text-sm text-muted-foreground">{title}</p>
            <h3 className="text-2xl font-bold">{value}</h3>
            {subtitle ? (
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
          <div className="text-primary">{icon}</div>
        </div>
      </CardContent>
    </Card>
  )
}

function roleLabel(teacher: User) {
  return teacher.position ? getPositionLabel(teacher.position) : '직책 미지정'
}

function affiliationLabel(teacher: User) {
  return teacher.program
    ? getTeacherProgramLabel(teacher.program)
    : getOfficerPositionLabel(teacher.officerPosition) || '소속 미지정'
}

export default function TeacherStatisticsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [teachers, setTeachers] = useState<User[]>([])
  const [records, setRecords] = useState<TeacherAttendance[]>([])
  const [semesters, setSemesters] = useState<Semester[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void Promise.all([getTeachers(), listTeacherAttendance(), listSemesters()])
      .then(([teacherList, attendance, semesterList]) => {
        if (cancelled) return
        setTeachers(teacherList)
        setRecords(attendance)
        setSemesters(semesterList)
      })
      .catch((error) => {
        if (!cancelled) {
          notifyError(errorText(error, '선생님 통계를 불러오지 못했습니다.'))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const currentSemester = pickCurrentSemester(semesters, koreanDateKey())
  const requestedSemester = searchParams.get('semester')
  const selectedSemesterId =
    requestedSemester === 'all'
      ? ''
      : requestedSemester || currentSemester?.id || ''
  const selectedSemester =
    semesters.find((semester) => semester.id === selectedSemesterId) || null

  const meetings = uniqueMeetingDates(records, selectedSemester).length
  const teacherRows = teachers.map((teacher) => ({
    teacher,
    stats: teacherSemesterAttendance(teacher.uid, records, selectedSemester),
  }))
  const averageRate = averageAttendanceRate(
    teacherRows.map((row) => row.stats.rate),
  )

  const groupStats = useMemo(() => {
    const groups = new Map<
      string,
      { label: string; count: number; rates: Array<number | null> }
    >()
    for (const row of teacherRows) {
      const label = `${roleLabel(row.teacher)} · ${affiliationLabel(row.teacher)}`
      const current = groups.get(label) || { label, count: 0, rates: [] }
      current.count += 1
      current.rates.push(row.stats.rate)
      groups.set(label, current)
    }
    return [...groups.values()].sort((left, right) =>
      left.label.localeCompare(right.label, 'ko'),
    )
  }, [teacherRows])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="outline" onClick={() => navigate('/reports')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          자료방
        </Button>
        <SemesterSelect
          semesters={semesters}
          value={selectedSemesterId}
          onChange={(semesterId) => {
            const next = new URLSearchParams(searchParams)
            next.set('semester', semesterId || 'all')
            setSearchParams(next, { replace: true })
          }}
        />
      </div>

      {semesters.length === 0 ? (
        <p className={captionClass}>
          등록된 학기가 없어 전체 선생님 출석 기록으로 집계합니다.
        </p>
      ) : selectedSemester ? (
        <p className={captionClass}>
          {selectedSemester.name} · {selectedSemester.startDate} ~{' '}
          {selectedSemester.endDate} · 지각은 출석으로 인정합니다.
        </p>
      ) : (
        <p className={captionClass}>
          전체 기간의 선생님 출석을 집계합니다. 지각은 출석으로 인정합니다.
        </p>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          불러오는 중...
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              title="활성 선생님 수"
              value={teachers.length}
              icon={<Users className="h-8 w-8" />}
            />
            <StatCard
              title="학기 모임 횟수"
              value={meetings}
              subtitle="선생님 출석 기록이 있는 날짜"
              icon={<CheckCircle className="h-8 w-8" />}
            />
            <StatCard
              title="전체 평균 출석률"
              value={formatAttendanceRate(averageRate)}
              subtitle="지각 포함, 모임이 없으면 -"
              icon={<CheckCircle className="h-8 w-8" />}
            />
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-semibold">역할·소속별 현황</h2>
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted">
                      <tr>
                        <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">
                          역할·소속
                        </th>
                        <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">
                          선생님 수
                        </th>
                        <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">
                          출석률
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {groupStats.map((group) => (
                        <tr key={group.label}>
                          <td className="whitespace-nowrap px-3 py-4 sm:px-4">{group.label}</td>
                          <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">{group.count}</td>
                          <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">
                            {formatAttendanceRate(
                              averageAttendanceRate(group.rates),
                            )}
                          </td>
                        </tr>
                      ))}
                      {groupStats.length === 0 ? (
                        <tr>
                          <td
                            colSpan={3}
                            className="px-4 py-8 text-center text-muted-foreground"
                          >
                            선생님 데이터가 없습니다.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-semibold">선생님별 학기 출석</h2>
            <p className={captionClass}>
              출석률은 출석과 지각을 더한 뒤 모임 횟수로 나눕니다. 지각 횟수는
              따로 표시합니다.
            </p>
            <div className="space-y-3 md:hidden">
              {teacherRows.map(({ teacher, stats }) => (
                <Card key={teacher.uid}>
                  <CardContent className="space-y-3 p-4">
                    <div>
                      <p className="font-semibold">{teacher.displayName}</p>
                      <p className={captionClass}>
                        {roleLabel(teacher)} · {affiliationLabel(teacher)}
                      </p>
                    </div>
                    <dl className="grid grid-cols-4 gap-2 text-center text-sm">
                      <div>
                        <dt className="text-muted-foreground">출석</dt>
                        <dd className="font-medium">{stats.present}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">지각</dt>
                        <dd className="font-medium">{stats.late}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">결석</dt>
                        <dd className="font-medium">{stats.absent}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">출석률</dt>
                        <dd className="font-medium">
                          {formatAttendanceRate(stats.rate)}
                        </dd>
                      </div>
                    </dl>
                  </CardContent>
                </Card>
              ))}
              {teacherRows.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  선생님 데이터가 없습니다.
                </p>
              ) : null}
            </div>
            <Card className="hidden md:block">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted">
                      <tr>
                        <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">
                          선생님
                        </th>
                        <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-left font-semibold">
                          역할·소속
                        </th>
                        <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">출석</th>
                        <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">지각</th>
                        <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">결석</th>
                        <th className="whitespace-nowrap px-3 py-3 sm:px-4 text-right font-semibold">
                          출석률
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {teacherRows.map(({ teacher, stats }) => (
                        <tr key={teacher.uid}>
                          <td className="whitespace-nowrap px-3 py-4 sm:px-4">{teacher.displayName}</td>
                          <td className="whitespace-nowrap px-3 py-4 sm:px-4">
                            {roleLabel(teacher)} · {affiliationLabel(teacher)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">{stats.present}</td>
                          <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">{stats.late}</td>
                          <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">{stats.absent}</td>
                          <td className="whitespace-nowrap px-3 py-4 sm:px-4 text-right">
                            {formatAttendanceRate(stats.rate)}
                          </td>
                        </tr>
                      ))}
                      {teacherRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-4 py-8 text-center text-muted-foreground"
                          >
                            선생님 데이터가 없습니다.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
