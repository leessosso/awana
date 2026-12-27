import { UserRole, type User } from '../models/User'
import { koreanDateKey } from './date'
import {
  canChangeSaturdayMark,
  canEditSaturdayRecord,
  canEditSaturdayRecordNow,
  isKoreanSaturday,
  koreanWeekday,
  recordKoreanDateKey,
} from './saturdayRecordLock'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function person(partial: Partial<User> & Pick<User, 'uid' | 'role'>): User {
  return {
    email: `${partial.uid}@example.com`,
    displayName: partial.uid,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    ...partial,
  }
}

const teacher = person({ uid: 'teacher', role: UserRole.TEACHER })
const ops = person({
  uid: 'ops',
  role: UserRole.TEACHER,
  position: 'operations_teacher' as User['position'],
})
const officer = person({
  uid: 'officer',
  role: UserRole.TEACHER,
  officerPosition: 'pastor' as User['officerPosition'],
})
const admin = person({
  uid: 'admin',
  role: UserRole.TEACHER,
  isAdmin: true,
})

// 2026-12-26은 토요일. 00:00 KST = 2026-12-25T15:00:00.000Z
const saturdayStart = new Date('2026-12-25T15:00:00.000Z')
const saturdayEnd = new Date('2026-12-26T14:59:59.000Z')
const sundayStart = new Date('2026-12-26T15:00:00.000Z')
const fridayEnd = new Date('2026-12-25T14:59:59.000Z')

assert(koreanDateKey(saturdayStart) === '2026-12-26', '토요일 00:00 KST 날짜')
assert(koreanDateKey(saturdayEnd) === '2026-12-26', '토요일 23:59 KST 날짜')
assert(koreanDateKey(sundayStart) === '2026-12-27', '일요일 00:00 KST 날짜')
assert(koreanDateKey(fridayEnd) === '2026-12-25', '금요일 23:59 KST 날짜')

assert(koreanWeekday(saturdayStart) === 6, '토요일 00:00 KST는 토요일')
assert(koreanWeekday(saturdayEnd) === 6, '토요일 23:59 KST는 토요일')
assert(koreanWeekday(sundayStart) === 0, '일요일 00:00 KST는 일요일')
assert(koreanWeekday(fridayEnd) === 5, '금요일 23:59 KST는 금요일')

assert(isKoreanSaturday(saturdayStart), '토요일 시작은 토요일')
assert(isKoreanSaturday(saturdayEnd), '토요일 끝은 토요일')
assert(!isKoreanSaturday(sundayStart), '일요일은 토요일이 아니다')
assert(!isKoreanSaturday(fridayEnd), '금요일은 토요일이 아니다')

assert(
  canEditSaturdayRecord(teacher, '2026-12-26', saturdayStart),
  '일반 선생님은 토요일 당일 기록을 연다',
)
assert(
  canEditSaturdayRecord(teacher, '2026-12-26', saturdayEnd),
  '일반 선생님은 토요일 23:59에도 연다',
)
assert(
  !canEditSaturdayRecord(teacher, '2026-12-26', sundayStart),
  '일요일이면 토요일 기록도 닫는다',
)
assert(
  !canEditSaturdayRecord(teacher, '2026-12-26', fridayEnd),
  '금요일이면 미리 열지 않는다',
)
assert(
  !canEditSaturdayRecord(teacher, '2026-12-19', saturdayStart),
  '토요일에도 지난 날짜는 닫는다',
)
assert(
  !canEditSaturdayRecord(teacher, '2026-12-27', saturdayStart),
  '토요일에도 미래 날짜는 닫는다',
)

assert(
  canEditSaturdayRecord(ops, '2026-12-26', saturdayStart),
  '운영 선생님은 담임 선생님처럼 토요일 당일 기록을 연다',
)
assert(
  !canEditSaturdayRecord(ops, '2026-12-19', fridayEnd),
  '운영 선생님은 평일에는 과거 기록을 열지 않는다',
)
assert(
  !canEditSaturdayRecord(ops, '2026-12-19', saturdayStart),
  '운영 선생님은 토요일에도 지난 날짜는 닫는다',
)
assert(
  !canEditSaturdayRecord(ops, '2026-12-26', sundayStart),
  '운영 선생님은 일요일이면 토요일 기록도 닫는다',
)
assert(
  !canChangeSaturdayMark(ops, '2026-12-19', null, saturdayStart),
  '운영 선생님은 지난 통과일을 지우지 않는다',
)
const opsOfficer = person({
  uid: 'ops-officer',
  role: UserRole.TEACHER,
  position: 'operations_teacher' as User['position'],
  officerPosition: 'general_secretary' as User['officerPosition'],
})
const opsAdmin = person({
  uid: 'ops-admin',
  role: UserRole.TEACHER,
  position: 'operations_teacher' as User['position'],
  isAdmin: true,
})
assert(
  canEditSaturdayRecord(opsOfficer, '2026-12-19', fridayEnd),
  '임원 직책을 함께 가진 운영 선생님은 평일 과거도 연다',
)
assert(
  canEditSaturdayRecord(opsAdmin, '2026-12-19', fridayEnd),
  '관리자인 운영 선생님은 평일 과거도 연다',
)
assert(
  canEditSaturdayRecord(officer, '2026-12-27', sundayStart),
  '임원은 일요일 미래도 연다',
)
assert(
  canEditSaturdayRecord(admin, '2026-12-19', fridayEnd),
  '관리자는 평일 과거도 연다',
)
assert(
  canEditSaturdayRecordNow(teacher, saturdayStart),
  '토요일 당일 새 기록은 연다',
)
assert(
  !canEditSaturdayRecordNow(teacher, fridayEnd),
  '평일 새 기록은 닫는다',
)

assert(
  recordKoreanDateKey(new Date('2026-12-26T00:00:00.000Z')) === '2026-12-26',
  'UTC 자정으로 저장한 선택 날짜는 같은 한국 날짜다',
)
assert(
  recordKoreanDateKey(new Date('2026-12-25T15:00:00.000Z')) === '2026-12-26',
  '한국 자정 Timestamp는 한국 날짜로 읽는다',
)
assert(recordKoreanDateKey('2026-12-26') === '2026-12-26', '문자열 날짜는 그대로 쓴다')

assert(
  canChangeSaturdayMark(teacher, undefined, '2026-12-26', saturdayStart),
  '토요일에 오늘 통과일을 찍는다',
)
assert(
  !canChangeSaturdayMark(teacher, undefined, '2026-12-19', saturdayStart),
  '토요일에도 지난 통과일은 찍지 않는다',
)
assert(
  !canChangeSaturdayMark(teacher, '2026-12-19', null, saturdayStart),
  '지난 통과일은 지우지 않는다',
)
assert(
  canChangeSaturdayMark(teacher, '김선생', '이선생', saturdayStart),
  '토요일에 날짜가 아닌 칸은 고친다',
)
assert(
  !canChangeSaturdayMark(teacher, '김선생', '이선생', fridayEnd),
  '평일에는 날짜가 아닌 칸도 닫는다',
)
assert(
  canChangeSaturdayMark(officer, '2026-12-19', '2026-12-20', fridayEnd),
  '임원은 평일 지난 통과일도 고친다',
)

console.log('saturday record lock ok')
