import { Club } from '../../constants'
import { AttendanceStatus, type Attendance } from '../../models/Attendance'
import type { Student } from '../../models/Student'
import { UserRole, type User } from '../../models/User'
import {
  buildTeacherDashboard,
  inferMeeting,
  type TeacherDashboardInput,
} from './teacherDashboardModel'

const now = new Date('2026-12-15T03:00:00.000Z')

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function teacher(partial: Partial<User> & Pick<User, 'uid'>): User {
  return {
    email: `${partial.uid}@example.com`,
    displayName: partial.uid,
    role: UserRole.TEACHER,
    program: 'Sparks',
    createdAt: now,
    ...partial,
  }
}

function student(partial: Partial<Student> & Pick<Student, 'id' | 'name'>): Student {
  return {
    club: Club.SPARKS,
    grade: 1,
    gender: 'male',
    createdAt: now,
    createdBy: 'seed',
    ...partial,
  }
}

const me = teacher({ uid: 'me', displayName: '이승석', team: 'red' })
const redColleague = teacher({ uid: 'red-2', displayName: '빨강동료', team: 'red' })
const greenTeacher = teacher({ uid: 'green-1', displayName: '초록선생', team: 'green' })
const teamlessTeacher = teacher({
  uid: 'none-1',
  displayName: '팀없는선생',
  team: undefined,
})

const teachers = [me, redColleague, greenTeacher, teamlessTeacher]

function view(students: Student[], teacherList: User[] = teachers) {
  const input: TeacherDashboardInput = {
    user: me,
    students,
    attendances: [],
    sparksSummaries: [],
    handbookProgress: [],
    news: [],
    pendingParentLinks: [],
    teamScores: [],
    teamScoresLoaded: false,
    teachers: teacherList,
    showAll: false,
    now,
  }
  return buildTeacherDashboard(input)
}

function studentCount(students: Student[], teacherList?: User[]): string {
  const value = view(students, teacherList).summary.find((item) => item.label === '학생')?.value
  assert(value, '학생 수가 없습니다.')
  return value
}

const assignedWithoutTeam = [1, 2, 3, 4, 5].map((index) =>
  student({
    id: `assigned-${index}`,
    name: `담당${index}`,
    assignedTeacherId: me.uid,
  }),
)

assert(
  studentCount(assignedWithoutTeam) === '5',
  'team 필드가 없어도 담당 선생님 team=red 이면 내 담당 5명으로 센다',
)
assert(
  !view(assignedWithoutTeam).tasks.some((task) => task.id === 'unassigned-team'),
  '담당 선생님에게 팀이 있으면 팀이 없는 아이로 알리지 않는다',
)
assert(
  studentCount(assignedWithoutTeam, []) === '5',
  '선생님 목록이 비어 있어도 로그인한 선생님 팀으로 담당 학생을 센다',
)

const teamless = student({
  id: 'teamless',
  name: '팀없음',
  assignedTeacherId: teamlessTeacher.uid,
})
const withTeamless = view([...assignedWithoutTeam, teamless])
assert(
  withTeamless.summary.find((item) => item.label === '학생')?.value === '5',
  '학생도 담당 선생님도 팀이 없으면 내 담당 수에 넣지 않는다',
)
const unassigned = withTeamless.tasks.find((task) => task.id === 'unassigned-team')
assert(unassigned?.detail === '팀없음', '실제 팀이 없는 아이만 알림에 남긴다')

assert(
  studentCount([
    student({
      id: 'same-team',
      name: '같은팀',
      assignedTeacherId: redColleague.uid,
    }),
  ]) === '1',
  '내가 담당이 아니어도 실제 팀이 같으면 포함한다',
)

assert(
  studentCount([
    student({
      id: 'other-team',
      name: '다른팀',
      assignedTeacherId: greenTeacher.uid,
    }),
    student({
      id: 'written-team',
      name: '문서팀',
      team: 'blue',
      assignedTeacherId: redColleague.uid,
    }),
    student({
      id: 'other-club',
      name: '다른클럽',
      club: Club.TNT,
      team: 'red',
    }),
  ]) === '0',
  '다른 팀, 학생 문서에 적힌 다른 팀, 다른 클럽은 뺀다',
)

assert(
  studentCount([
    student({
      id: 'mine-other-club',
      name: '내다른클럽',
      club: Club.TNT,
      assignedTeacherId: me.uid,
    }),
    student({
      id: 'expired-temp',
      name: '만료임시',
      assignedTeacherId: greenTeacher.uid,
      tempAssignedTeacherId: me.uid,
      tempAssignedUntil: new Date('2026-01-01T00:00:00.000Z'),
    }),
  ]) === '2',
  '내가 담당이거나 임시 담당이면 클럽·실제 팀과 관계없이 포함한다',
)

assert(
  studentCount([
    student({
      id: 'active-temp',
      name: '임시빨강',
      assignedTeacherId: greenTeacher.uid,
      tempAssignedTeacherId: redColleague.uid,
      tempAssignedUntil: new Date('2026-12-31T00:00:00.000Z'),
    }),
  ]) === '1',
  '유효한 임시 담당 선생님의 팀으로 실제 팀을 정한다',
)

const watched = view([
  student({
    id: 'old',
    name: '오래된',
    assignedTeacherId: me.uid,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  }),
])
assert(
  watched.watchStudents[0]?.meta === 'Sparks · 빨강팀',
  '챙겨야 할 아이에도 담당 선생님 팀을 보여 준다',
)

const assignedRows = view([
  student({ id: 'mine', name: '내아이', assignedTeacherId: me.uid }),
  student({ id: 'same-team-row', name: '같은팀아이', assignedTeacherId: redColleague.uid }),
  student({
    id: 'inactive-mine',
    name: '쉰아이',
    assignedTeacherId: me.uid,
    isActive: false,
  }),
])
assert(
  assignedRows.assignedStudents.map((item) => item.id).join() === 'mine',
  '내 담당 아이는 같은 팀이 아니라 나에게 배정된 활성 학생만 담는다',
)
assert(
  assignedRows.assignedStudents[0]?.to === '/students/mine',
  '담당 아이 이름은 학생 정보로 연결한다',
)

const sparksMeetingLinks = view([]).meetingLinks
assert(
  sparksMeetingLinks.map((link) => link.label).join() === '핸드북 검사,팀활동 점수,출석 체크',
  '이번 주 어와나 바로가기는 핸드북 검사, 팀활동 점수, 출석 체크 순서다',
)
assert(
  sparksMeetingLinks.every((link) => link.label !== '진행 슬라이드'),
  '이번 주 어와나 바로가기에는 진행 슬라이드가 없다',
)
assert(
  sparksMeetingLinks[0]?.to === '/handbook?date=2026-12-15&program=Sparks',
  '핸드북 검사는 담당 클럽과 이번 주 어와나 날짜로 연다',
)
assert(
  sparksMeetingLinks[1]?.to === '/team-activity-score?date=2026-12-15&program=Sparks',
  '팀활동 점수는 담당 클럽과 이번 주 어와나 날짜로 연다',
)
assert(
  sparksMeetingLinks[2]?.to === '/attendance?date=2026-12-15',
  '출석 체크는 이번 주 어와나 날짜로 연다',
)

function attendanceOn(date: string): Attendance {
  return {
    id: `att-${date}`,
    studentId: 'mine',
    date: new Date(`${date}T00:00:00.000Z`),
    status: AttendanceStatus.PRESENT,
    checkedBy: 'me',
  }
}

const saturdayMeeting = inferMeeting(
  [attendanceOn('2026-12-05'), attendanceOn('2026-12-12')],
  now,
)
assert(
  saturdayMeeting.headline.endsWith('다음 토요일'),
  '추론한 다음 수업이 토요일이면 다음 토요일로 적는다',
)

const wednesdayMeeting = inferMeeting(
  [attendanceOn('2026-12-02'), attendanceOn('2026-12-09')],
  now,
)
assert(
  wednesdayMeeting.headline.endsWith('다음 수업'),
  '추론한 다음 수업이 토요일이 아니면 다음 수업으로 적는다',
)

assert(
  view([]).watchNote.includes('뺍니다.'),
  '챙겨야 할 아이 안내에서 제외한다는 말을 뺍니다로 적는다',
)
assert(
  !view([]).watchNote.includes('모임'),
  '챙겨야 할 아이 안내는 수업 기준으로 적는다',
)

const tntTeacher = teacher({ uid: 'tnt-1', displayName: '티앤티선생', program: 'T&T', team: 'blue' })
const tntLinks = buildTeacherDashboard({
  user: tntTeacher,
  students: [],
  attendances: [],
  sparksSummaries: [],
  handbookProgress: [],
  news: [],
  pendingParentLinks: [],
  teamScores: [],
  teamScoresLoaded: false,
  teachers: [tntTeacher],
  showAll: false,
  now,
}).meetingLinks
assert(
  tntLinks[0]?.to === '/handbook?date=2026-12-15&program=T%26T',
  'T&T 선생님의 핸드북 검사는 T&T 클럽으로 연다',
)
assert(
  tntLinks[1]?.to === '/team-activity-score?date=2026-12-15&program=T%26T',
  'T&T 선생님의 팀활동 점수는 T&T 클럽으로 연다',
)

console.log('teacher dashboard team scope ok')
