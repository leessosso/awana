import { AttendanceStatus, type Attendance } from '../models/Attendance'
import {
  TeacherAttendanceStatus,
  isTeacherAttended,
  normalizeTeacherAttendanceStatus,
  teacherAttendanceLabel,
  type TeacherAttendance,
} from '../models/TeacherAttendance'
import type { Semester } from '../models/Semester'
import {
  averageAttendanceRate,
  formatAttendanceRate,
  pickCurrentSemester,
  studentSemesterAttendance,
  teacherSemesterAttendance,
  uniqueMeetingDates,
} from './attendanceRate'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

const semester = {
  startDate: '2026-03-01',
  endDate: '2026-07-31',
}

function studentRecord(
  studentId: string,
  date: string,
  status: AttendanceStatus,
): Attendance {
  return {
    id: `${studentId}-${date}`,
    studentId,
    date: new Date(`${date}T00:00:00.000Z`),
    status,
    checkedBy: 'teacher',
  }
}

function teacherRecord(
  teacherId: string,
  date: string,
  status: TeacherAttendanceStatus | 'late',
): TeacherAttendance {
  return {
    id: `${date}_${teacherId}`,
    teacherId,
    teacherName: teacherId,
    date,
    status: status as TeacherAttendanceStatus,
    checkedBy: 'ops',
    createdAt: new Date(`${date}T00:00:00.000Z`),
  }
}

const studentRecords = [
  studentRecord('a', '2026-03-08', AttendanceStatus.PRESENT),
  studentRecord('b', '2026-03-08', AttendanceStatus.ABSENT),
  studentRecord('a', '2026-03-15', AttendanceStatus.PRESENT),
  studentRecord('b', '2026-03-15', AttendanceStatus.PRESENT),
  studentRecord('a', '2026-08-02', AttendanceStatus.PRESENT),
]

assert(
  uniqueMeetingDates(studentRecords, semester).join(',') ===
    '2026-03-08,2026-03-15',
  '학기 안의 모임 날짜만 센다',
)

const studentA = studentSemesterAttendance('a', studentRecords, semester)
assert(studentA.meetings === 2, '학생 분모는 학기 모임 횟수다')
assert(studentA.present === 2, '학생 출석 횟수를 센다')
assert(studentA.absent === 0, '모두 출석이면 결석은 0이다')
assert(studentA.rate === 100, '학생 출석률은 출석/모임이다')

const studentB = studentSemesterAttendance('b', studentRecords, semester)
assert(studentB.present === 1, '결석한 날은 출석에 넣지 않는다')
assert(studentB.absent === 1, '모임 대비 빠진 날을 결석으로 본다')
assert(studentB.rate === 50, '학생 출석률 50%')

const empty = studentSemesterAttendance('a', [], semester)
assert(empty.meetings === 0, '모임이 없으면 분모는 0이다')
assert(empty.rate === null, '모임이 없으면 출석률은 계산하지 않는다')
assert(formatAttendanceRate(empty.rate) === '-', '모임이 없으면 -로 표시한다')
assert(formatAttendanceRate(66.6) === '67%', '출석률은 반올림해 표시한다')

assert(
  !('LATE' in TeacherAttendanceStatus),
  '선생님 출석 상태에서 지각을 제거한다',
)
assert(
  Object.values(TeacherAttendanceStatus).join(',') === 'present,absent',
  '선생님 출석은 출석과 결석만 저장한다',
)
assert(
  normalizeTeacherAttendanceStatus('late') === TeacherAttendanceStatus.PRESENT,
  '예전 지각 값은 출석으로 읽는다',
)
assert(
  normalizeTeacherAttendanceStatus('present') ===
    TeacherAttendanceStatus.PRESENT,
  '출석 값은 그대로 읽는다',
)
assert(
  normalizeTeacherAttendanceStatus('absent') === TeacherAttendanceStatus.ABSENT,
  '결석 값은 그대로 읽는다',
)
assert(isTeacherAttended('late'), '예전 지각 값도 출석으로 본다')
assert(!isTeacherAttended('absent'), '결석은 출석으로 보지 않는다')
assert(
  teacherAttendanceLabel(normalizeTeacherAttendanceStatus('late')) === '출석',
  '예전 지각 값은 출석으로 표시한다',
)

const teacherRecords = [
  teacherRecord('t1', '2026-03-08', TeacherAttendanceStatus.PRESENT),
  teacherRecord('t2', '2026-03-08', 'late'),
  teacherRecord('t1', '2026-03-15', 'late'),
  teacherRecord('t2', '2026-03-15', TeacherAttendanceStatus.ABSENT),
  teacherRecord('t1', '2026-08-02', TeacherAttendanceStatus.PRESENT),
]

const teacher1 = teacherSemesterAttendance('t1', teacherRecords, semester)
assert(teacher1.present === 2, '예전 지각 기록도 출석 횟수에 넣는다')
assert(teacher1.attended === 2, '선생님 출석으로 인정한 횟수')
assert(teacher1.absent === 0, '모두 출석이면 결석은 0이다')
assert(teacher1.rate === 100, '선생님 출석률은 출석/모임이다')
assert(!('late' in teacher1), '선생님 집계에서 지각 횟수를 뺀다')

const teacher2 = teacherSemesterAttendance('t2', teacherRecords, semester)
assert(teacher2.present === 1, '예전 지각 기록은 출석으로 센다')
assert(teacher2.absent === 1, '선생님 결석 횟수')
assert(teacher2.attended === 1, '출석으로 인정한 횟수')
assert(teacher2.rate === 50, '선생님 출석률 50%')

assert(
  averageAttendanceRate([100, 50, null]) === 75,
  '평균 출석률은 계산 가능한 값만 쓴다',
)
assert(averageAttendanceRate([null, null]) === null, '평균도 모임이 없으면 없다')

const semesters: Semester[] = [
  {
    id: 'old',
    name: '지난 학기',
    startDate: '2025-09-01',
    endDate: '2026-02-28',
    isActive: true,
    createdAt: new Date(),
    createdBy: 'ops',
  },
  {
    id: 'now',
    name: '현재 학기',
    startDate: '2026-03-01',
    endDate: '2026-07-31',
    isActive: true,
    createdAt: new Date(),
    createdBy: 'ops',
  },
]
assert(
  pickCurrentSemester(semesters, '2026-04-01')?.id === 'now',
  '오늘이 포함된 학기를 현재 학기로 본다',
)
assert(
  pickCurrentSemester(semesters, '2026-08-15') === null,
  '기간 밖이면 현재 학기가 없다',
)

console.log('attendance rate ok')
