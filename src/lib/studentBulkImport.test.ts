import {
  buildCsv,
  decodeTableFile,
  detectDelimiter,
  detectHeader,
  mapHeaderRow,
  missingRequiredFields,
  parseDelimitedText,
  setColumnMapping,
} from './tableImport'
import {
  birthDateToDate,
  buildStudentImportFailureCsv,
  buildStudentImportRows,
  buildStudentImportTemplate,
  defaultIncludedRows,
  mappingForHeaderChoice,
  matchAssignedTeacher,
  normalizeBirthDate,
  normalizeClub,
  normalizeGender,
  normalizeTeam,
  readStudentImportTable,
  STUDENT_IMPORT_FIELDS,
  summarizeStudentImport,
} from './studentBulkImport'
import { Club } from '../constants'
import type { User } from '../models/User'
import { UserRole } from '../models/User'

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message)
}

function equal(actual: unknown, expected: unknown, message: string) {
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  if (a !== e) throw new Error(`${message}\n  기대: ${e}\n  실제: ${a}`)
}

// --- 파싱 ---
{
  const tsv = parseDelimitedText('이름\t클럽\t성별\n홍길동\t스팍스\t남\n\n김영희\tT&T\t여\n')
  equal(tsv.delimiter, '\t', '탭 구분자를 알아본다')
  equal(tsv.rows, [['이름', '클럽', '성별'], ['홍길동', '스팍스', '남'], ['김영희', 'T&T', '여']], 'TSV 행과 빈 줄 제거')
  equal(tsv.lineNumbers, [1, 2, 4], '빈 줄을 건너뛰어도 원본 줄 번호를 유지한다')

  const csv = parseDelimitedText('\uFEFF이름,주소,특이사항\r\n홍길동,"서울시, 강서구","첫 줄\n둘째 줄"\r\n김영희,"따옴표 ""안""",\r\n')
  equal(csv.delimiter, ',', 'BOM이 있어도 쉼표 구분자를 알아본다')
  equal(
    csv.rows,
    [
      ['이름', '주소', '특이사항'],
      ['홍길동', '서울시, 강서구', '첫 줄\n둘째 줄'],
      ['김영희', '따옴표 "안"', ''],
    ],
    '따옴표 안 쉼표·줄바꿈·이스케이프 따옴표를 읽는다',
  )
  equal(csv.lineNumbers, [1, 2, 4], '따옴표 안 줄바꿈 뒤의 줄 번호')

  equal(detectDelimiter('a;b;c\n1;2;3'), ';', '세미콜론 구분자')
  equal(parseDelimitedText('').rows, [], '빈 입력')
  equal(parseDelimitedText('   \n\n').rows, [], '공백뿐인 줄은 버린다')
}

// --- CSV 생성 ---
{
  const csv = buildCsv([['이름', '주소'], ['홍길동', '서울, 강서구']])
  assert(csv.charCodeAt(0) === 0xfeff, 'CSV는 UTF-8 BOM으로 시작한다')
  equal(csv.slice(1), '이름,주소\r\n홍길동,"서울, 강서구"\r\n', '쉼표가 있는 셀은 따옴표로 감싼다')
  const template = buildStudentImportTemplate()
  assert(template.charCodeAt(0) === 0xfeff, '템플릿도 BOM으로 시작한다')
  const parsedTemplate = parseDelimitedText(template)
  equal(parsedTemplate.rows[0], STUDENT_IMPORT_FIELDS.map((field) => field.label), '템플릿 머리글')
  equal(parsedTemplate.rows.length, 3, '템플릿 예시 2행')
  const roundTrip = readStudentImportTable(template)
  assert(roundTrip.hasHeader, '템플릿 첫 줄은 머리글로 인식된다')
  equal(missingRequiredFields(roundTrip.mapping, STUDENT_IMPORT_FIELDS), [], '템플릿은 필수 열이 모두 연결된다')

  const decoded = decodeTableFile(new TextEncoder().encode('\uFEFF이름,클럽').buffer)
  equal(decoded, '이름,클럽', '업로드 파일의 BOM을 떼고 UTF-8로 읽는다')

  const failure = buildStudentImportFailureCsv([{ lineNumber: 3, name: '홍길동', reason: '권한, 없음' }])
  equal(failure.slice(1), '줄 번호,이름,실패 사유\r\n3,홍길동,"권한, 없음"\r\n', '실패 결과 CSV')
}

// --- 머리글 매핑 ---
{
  const mapping = mapHeaderRow(['학생 이름', '소속 클럽', '성별', '생일', '비고', '알 수 없음'], STUDENT_IMPORT_FIELDS)
  equal(mapping, ['name', 'club', 'gender', 'birthDate', 'specialNote', null], '한글 머리글 별칭 자동 매핑')
  equal(mapHeaderRow(['Name', 'CLUB', 'Gender'], STUDENT_IMPORT_FIELDS), ['name', 'club', 'gender'], '영문 머리글')
  equal(mapHeaderRow(['이름', '이름', '클럽'], STUDENT_IMPORT_FIELDS), ['name', null, 'club'], '같은 필드는 앞 열만')
  equal(mapHeaderRow(['이름(필수)', '클럽 *'], STUDENT_IMPORT_FIELDS), ['name', 'club'], '괄호·별표가 붙은 머리글')

  const detected = readStudentImportTable('이름\t클럽\t성별\n홍길동\t스팍스\t남')
  assert(detected.hasHeader, '머리글 자동 인식')
  const noHeader = readStudentImportTable('홍길동\t스팍스\t남\n김영희\t트렉\t여')
  assert(!noHeader.hasHeader, '머리글이 없으면 데이터로 본다')
  equal(noHeader.mapping, ['name', 'club', 'gender'], '머리글이 없으면 순서대로 맞춘다')
  equal(detectHeader([], STUDENT_IMPORT_FIELDS).hasHeader, false, '빈 표')

  const table = parseDelimitedText('홍길동\t스팍스\t남')
  equal(mappingForHeaderChoice(table, false), ['name', 'club', 'gender'], '머리글 아님 선택 시 순서 매핑')

  const changed = setColumnMapping(['name', 'club', null], 2, 'club')
  equal(changed, ['name', null, 'club'], '다른 열로 옮기면 이전 열은 비운다')
  equal(missingRequiredFields(['name', 'club', null], STUDENT_IMPORT_FIELDS).map((f) => f.key), ['gender'], '빠진 필수 열')
}

// --- 값 정규화 ---
{
  equal(normalizeClub('스팍스'), Club.SPARKS, '스팍스')
  equal(normalizeClub('Sparks'), Club.SPARKS, 'Sparks')
  equal(normalizeClub('티앤티'), Club.TNT, '티앤티')
  equal(normalizeClub('T & T'), Club.TNT, 'T & T')
  equal(normalizeClub('tnt'), Club.TNT, 'tnt')
  equal(normalizeClub('트렉'), Club.TREK, '트렉')
  equal(normalizeClub('트랙'), Club.TREK, '트랙')
  equal(normalizeClub('유치부'), undefined, '모르는 클럽')

  equal(normalizeGender('남'), 'male', '남')
  equal(normalizeGender('남자'), 'male', '남자')
  equal(normalizeGender('M'), 'male', 'M')
  equal(normalizeGender('여'), 'female', '여')
  equal(normalizeGender('여자'), 'female', '여자')
  equal(normalizeGender('f'), 'female', 'f')
  equal(normalizeGender('모름'), undefined, '모르는 성별')

  equal(normalizeTeam('빨강'), 'red', '빨강')
  equal(normalizeTeam('파란색'), 'blue', '파랑')
  equal(normalizeTeam('초록팀'), 'green', '초록')
  equal(normalizeTeam('Yellow'), 'yellow', 'yellow')
  equal(normalizeTeam('보라'), undefined, '모르는 팀')

  equal(normalizeBirthDate('2018-03-05'), { ok: true, value: '2018-03-05' }, 'YYYY-MM-DD')
  equal(normalizeBirthDate('2018.3.5'), { ok: true, value: '2018-03-05' }, 'YYYY.M.D')
  equal(normalizeBirthDate('2018/03/05'), { ok: true, value: '2018-03-05' }, 'YYYY/MM/DD')
  equal(normalizeBirthDate('2018년 3월 5일'), { ok: true, value: '2018-03-05' }, '한글 날짜')
  equal(normalizeBirthDate('20180305'), { ok: true, value: '2018-03-05' }, 'YYYYMMDD')
  equal(normalizeBirthDate(''), { ok: true }, '빈 생년월일은 선택값')
  assert(!normalizeBirthDate('2018-02-30').ok, '없는 날짜는 오류')
  assert(!normalizeBirthDate('3월 5일').ok, '연도 없는 날짜는 오류')

  const date = birthDateToDate('2018-03-05')
  equal(date.toISOString(), '2018-03-05T03:00:00.000Z', '생년월일은 한국 시간 정오로 저장한다')
}

// --- 담당 선생님 매칭 ---
function teacher(uid: string, displayName: string, program: User['program'], extra: Partial<User> = {}): User {
  return {
    uid,
    email: `${uid}@example.com`,
    displayName,
    role: UserRole.TEACHER,
    createdAt: new Date(),
    program,
    ...extra,
  }
}

const teachers: User[] = [
  teacher('t1', '김선생', 'Sparks', { loginId: 'kim' }),
  teacher('t2', '이선생', 'Sparks'),
  teacher('t3', '이선생', 'Sparks'),
  teacher('t4', '박선생', 'T&T'),
  teacher('t5', '최선생', 'Sparks', { isActive: false }),
]

{
  equal(matchAssignedTeacher('김선생', Club.SPARKS, teachers).teacherId, 't1', '이름으로 매칭')
  equal(matchAssignedTeacher('kim', Club.SPARKS, teachers).teacherId, 't1', '로그인 아이디로 매칭')
  equal(matchAssignedTeacher(' 김 선생 ', Club.SPARKS, teachers).teacherId, 't1', '공백은 무시')
  assert(matchAssignedTeacher('이선생', Club.SPARKS, teachers).warning?.includes('2명'), '동명이인 경고')
  assert(matchAssignedTeacher('박선생', Club.SPARKS, teachers).warning?.includes('클럽 선생님이 아니어서'), '다른 클럽 경고')
  assert(matchAssignedTeacher('없는선생', Club.SPARKS, teachers).warning?.includes('찾지 못해'), '미매칭 경고')
  assert(matchAssignedTeacher('최선생', Club.SPARKS, teachers).warning?.includes('찾지 못해'), '비활성 선생님은 제외')
  equal(matchAssignedTeacher('', Club.SPARKS, teachers), {}, '빈 담당 선생님은 문제 없음')
}

// --- 행 검증과 중복 ---
{
  const text = [
    '이름,클럽,성별,생년월일,팀,담당 선생님,주소,특이사항',
    '홍길동,스팍스,남,2018.03.05,초록,김선생,서울시 강서구,',
    '김영희,티앤티,여자,,파랑,,,,',
    '박민수,트랙,F,2012/01/02,,,,,,',
    ',스팍스,남,,,,,',
    '오류클럽,유치부,남,,,,,',
    '오류성별,스팍스,모름,,,,,',
    '오류날짜,스팍스,남,2018-02-30,,,,',
    '오류팀,스팍스,남,,보라,,,',
    `긴주소,스팍스,남,,,,${'가'.repeat(301)},`,
    `긴메모,스팍스,남,,,,,${'나'.repeat(4001)}`,
    '기존학생,스팍스,남,2017-05-05,,,,,',
    '생일없음,T&T,여,,,,,,',
    '홍길동,스팍스,남,2018-03-05,,,,,',
    '동명이선생,스팍스,남,,,이선생,,',
  ].join('\n')
  const parsed = readStudentImportTable(text)
  assert(parsed.hasHeader, '검증용 표 머리글 인식')
  const existing = [
    { name: '기존학생', club: 'Sparks', birthDate: new Date('2017-05-05T03:00:00+09:00') },
    { name: '생일없음', club: 'T&T' },
    { name: '기존학생', club: 'T&T', birthDate: new Date('2017-05-05T03:00:00+09:00') },
  ]
  const rows = buildStudentImportRows({
    table: parsed.table,
    hasHeader: parsed.hasHeader,
    mapping: parsed.mapping,
    existingStudents: existing,
    teachers,
  })
  equal(rows.length, 14, '데이터 행 수')
  const byName = (name: string) => rows.filter((row) => (row.raw.name ?? '') === name)

  const hong = byName('홍길동')
  equal(hong[0].values, {
    name: '홍길동',
    club: 'Sparks',
    grade: 2,
    gender: 'male',
    birthDate: '2018-03-05',
    team: 'green',
    assignedTeacherId: 't1',
    address: '서울시 강서구',
  }, '정상 행 값과 클럽별 학년')
  equal(hong[0].lineNumber, 2, '첫 데이터 줄 번호')
  equal(hong.map((row) => row.status), ['duplicate', 'duplicate'], '붙여넣기 안 이름+생년월일 중복은 두 행 모두 경고')
  equal(hong.map((row) => row.defaultIncluded), [false, false], '중복 의심은 기본 제외')

  equal(byName('김영희')[0].values?.club, 'T&T', '티앤티 변환')
  equal(byName('김영희')[0].values?.gender, 'female', '여자 변환')
  equal(byName('김영희')[0].values?.grade, 3, 'T&T 학년')
  equal(byName('박민수')[0].values?.club, 'Trek', '트랙 변환')
  equal(byName('박민수')[0].values?.grade, 4, 'Trek 학년')
  equal(byName('박민수')[0].status, 'ready', '정상 Trek 행')

  assert(byName('')[0]?.errors.some((e) => e.includes('이름')), '이름 누락 오류')
  const emptyName = rows.find((row) => !(row.raw.name ?? ''))
  assert(emptyName?.status === 'error' && emptyName.defaultIncluded === false, '오류 행은 자동 제외')
  assert(byName('오류클럽')[0].errors.some((e) => e.includes('클럽을 알 수 없습니다')), '클럽 오류')
  assert(byName('오류성별')[0].errors.some((e) => e.includes('성별을 알 수 없습니다')), '성별 오류')
  assert(byName('오류날짜')[0].errors.some((e) => e.includes('없는 날짜')), '날짜 오류')
  assert(byName('오류팀')[0].errors.some((e) => e.includes('팀을 알 수 없습니다')), '팀 오류')
  assert(byName('긴주소')[0].errors.some((e) => e.includes('주소는 300자')), '주소 길이 오류')
  assert(byName('긴메모')[0].errors.some((e) => e.includes('특이사항은 4000자')), '특이사항 길이 오류')

  equal(byName('기존학생')[0].status, 'duplicate', '기존 학생과 이름+생년월일 중복')
  equal(byName('생일없음')[0].status, 'duplicate', '생년월일 없으면 기존 학생과 이름+클럽 중복')

  const ambiguous = byName('동명이선생')[0]
  equal(ambiguous.status, 'ready', '담당 선생님 동명이인은 경고일 뿐 등록은 가능')
  assert(ambiguous.warnings.some((w) => w.includes('2명')), '동명이인 경고 문구')
  equal(ambiguous.values?.assignedTeacherId, undefined, '동명이인은 배정하지 않는다')

  const included = defaultIncludedRows(rows)
  const summary = summarizeStudentImport(rows, included)
  equal(summary.total, 14, '전체')
  equal(summary.errors, 7, '오류 행 수')
  equal(summary.duplicateExcluded, 4, '중복 제외 행 수')
  equal(summary.planned, 3, '등록 예정: 김영희, 박민수, 동명이선생')

  // 동명이인이 실제 다른 학생이면 중복 행을 체크해 포함할 수 있다.
  const withDuplicate = new Set(included)
  withDuplicate.add(rows.indexOf(hong[1]))
  equal(summarizeStudentImport(rows, withDuplicate).planned, 4, '중복 행을 포함하면 등록 예정에 들어간다')
}

// --- 머리글 없는 붙여넣기 ---
{
  const parsed = readStudentImportTable('홍길동\t스팍스\t남\t2018-03-05\n김철수\tTrek\tM')
  const rows = buildStudentImportRows({
    table: parsed.table,
    hasHeader: parsed.hasHeader,
    mapping: parsed.mapping,
    existingStudents: [],
    teachers,
  })
  equal(rows.map((row) => row.values?.name), ['홍길동', '김철수'], '머리글 없는 표도 읽는다')
  equal(rows[0].lineNumber, 1, '머리글이 없으면 1번째 줄부터')
}

// 생년월일이 같아도 이름이 다르면 중복이 아니다. 같은 이름이라도 생년월일이 다르면 중복이 아니다.
{
  const parsed = readStudentImportTable('이름,클럽,성별,생년월일\n홍길동,스팍스,남,2018-03-05\n홍길동,스팍스,남,2019-03-05\n김철수,스팍스,남,2018-03-05')
  const rows = buildStudentImportRows({
    table: parsed.table,
    hasHeader: true,
    mapping: parsed.mapping,
    existingStudents: [],
    teachers,
  })
  equal(rows.map((row) => row.status), ['ready', 'ready', 'ready'], '이름이나 생년월일이 다르면 중복 아님')
}

console.log('studentBulkImport tests passed')
