import { readFileSync } from 'node:fs'
import {
  buildExcelFile,
  excelRowsToParsedTable,
  formatExcelNumber,
  isLegacyXlsBuffer,
  isXlsxBuffer,
  parsedTableToDelimitedText,
  readExcelTable,
} from '../src/lib/excelTable'
import { parseDelimitedText } from '../src/lib/tableImport'
import {
  buildStudentImportRows,
  readStudentImportTable,
  STUDENT_IMPORT_FIELDS,
  STUDENT_IMPORT_TEMPLATE_COLUMN_WIDTHS,
  studentImportFailureRows,
  studentImportTemplateRows,
} from '../src/lib/studentBulkImport'

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message)
}

function equal(actual: unknown, expected: unknown, message: string) {
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  if (a !== e) throw new Error(`${message}\n  기대: ${e}\n  실제: ${a}`)
}

function fixture(name: string): ArrayBuffer {
  const buffer = readFileSync(new URL(`./fixtures/excel/${name}`, import.meta.url))
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer
}

async function main() {
  // --- 셀 값 변환 ---
  {
    equal(formatExcelNumber(1012345678), '01012345678', '형식 없는 휴대전화 숫자는 앞자리 0을 살린다')
    equal(formatExcelNumber(1012345678, '000-0000-0000'), '01012345678', '0 자리 표시 형식이면 자리 수만큼 0을 채운다')
    equal(formatExcelNumber(212345678, '000-000-0000'), '0212345678', '지역번호 0 채움')
    equal(formatExcelNumber(2), '2', '학년 같은 작은 숫자는 그대로')
    equal(formatExcelNumber(3.5), '3.5', '소수')
    equal(formatExcelNumber(43164), '43164', '날짜 범위 숫자라도 형식이 없으면 숫자 그대로')
    equal(formatExcelNumber(1234, 'yyyy-mm-dd'), '1234', '날짜 형식 문자열의 글자를 0 자리로 세지 않는다')
  }

  // --- 행 변환: 빈 행, 공백, 줄 번호 ---
  {
    const table = excelRowsToParsedTable([
      [{ value: '이름' }, { value: '클럽' }, { value: null }],
      [{ value: null }, { value: null }, { value: null }],
      [{ value: '  홍길동 ' }, { value: '스팍스' }, { value: null }],
      [],
      [{ value: '김영희' }, { value: null }, { value: null }],
    ])
    equal(
      table.rows,
      [
        ['이름', '클럽'],
        ['홍길동', '스팍스'],
        ['김영희', ''],
      ],
      '빈 행과 끝의 빈 열을 정리하고 앞뒤 공백을 지운다',
    )
    equal(table.lineNumbers, [1, 3, 5], '빈 행을 빼도 엑셀 행 번호를 유지한다')

    const text = parsedTableToDelimitedText({
      delimiter: '\t',
      rows: [
        ['이름', '비고'],
        ['홍길동', '첫 줄\n둘째\t칸 "인용"'],
      ],
      lineNumbers: [1, 3],
    })
    const reparsed = parseDelimitedText(text)
    equal(
      reparsed.rows,
      [
        ['이름', '비고'],
        ['홍길동', '첫 줄\n둘째\t칸 "인용"'],
      ],
      '탭 텍스트로 바꿔도 줄바꿈·탭·따옴표가 든 셀을 지킨다',
    )
    equal(reparsed.lineNumbers, [1, 3], '텍스트로 바꿔도 줄 번호를 지킨다')
  }

  // --- 파일 형식 판별 ---
  {
    assert(isXlsxBuffer(fixture('libreoffice-roster.xlsx')), 'xlsx는 ZIP 서명으로 알아본다')
    assert(isLegacyXlsBuffer(fixture('libreoffice-roster.xls')), '예전 xls 형식을 알아본다')
    assert(!isXlsxBuffer(new TextEncoder().encode('이름,클럽').buffer), '텍스트 파일은 xlsx가 아니다')
  }

  // --- LibreOffice로 저장한 실제 xlsx: 날짜 서식, 숫자 전화번호, 빈 행, 공백 ---
  {
    const table = await readExcelTable(fixture('libreoffice-roster.xlsx'))
    equal(table.rows[0], STUDENT_IMPORT_FIELDS.map((field) => field.label), '첫 번째 시트 머리글')
    equal(
      table.rows[1],
      ['홍길동', '스팍스', '남', '2018-03-05', '초록', '김선생', '홍부모', '01012345678', '서울시 강서구', ''],
      '날짜 셀(yyyy-mm-dd 서식)과 숫자 전화번호를 문자열로 바꾼다',
    )
    equal(table.rows[2][3], '2015-07-21', '한국어 날짜 서식(yyyy년 m월 d일)도 YYYY-MM-DD')
    equal(table.rows[3][0], '박민수', '앞뒤 공백 정리')
    equal(table.rows[3][3], '2016-01-02', 'm/d/yy 날짜 서식')
    equal(table.rows.length, 5, '빈 행은 무시하고 첫 번째 시트만 읽는다')
    equal(table.lineNumbers, [1, 2, 3, 5, 6], '엑셀 행 번호를 줄 번호로 쓴다')
    equal(table.rows[4][3], '43164', '서식 없는 숫자 날짜는 숫자 그대로 두고 미리보기에서 오류로 알린다')

    const parsed = readStudentImportTable(parsedTableToDelimitedText(table))
    assert(parsed.hasHeader, '엑셀 머리글을 인식한다')
    const rows = buildStudentImportRows({
      table: parsed.table,
      hasHeader: parsed.hasHeader,
      mapping: parsed.mapping,
      existingStudents: [],
      teachers: [],
    })
    equal(rows.map((row) => row.values?.birthDate), ['2018-03-05', '2015-07-21', '2016-01-02', undefined], '학생 등록 값의 생년월일')
    equal(rows[0].values?.parentPhone, '01012345678', '숫자로 저장된 연락처')
    equal(rows[3].status, 'error', '서식 없는 숫자 생년월일은 오류로 표시')
  }

  // --- 수식 결과 날짜, 불리언 ---
  {
    const table = await readExcelTable(fixture('libreoffice-formula.xlsx'))
    const formulaRow = table.rows.find((row) => row[0] === '수식')
    equal(formulaRow?.[3], '2014-01-02', '수식으로 계산된 날짜 셀')
    equal(table.lineNumbers, [1, 2, 4, 5, 6, 7, 8], '중간의 빈 행(3행)을 건너뛴 행 번호')
  }

  // --- 셀 안 줄바꿈 ---
  {
    const table = await readExcelTable(fixture('google-like.xlsx'))
    equal(table.rows[1][5], '줄1\n줄2', '셀 안 줄바꿈 유지')
    equal(table.rows[2][0], '김영희', '공백 정리')
    const reparsed = parseDelimitedText(parsedTableToDelimitedText(table))
    equal(reparsed.rows, table.rows, '엑셀 → 텍스트 → 다시 읽기 결과가 같다')
    // 셀 안 줄바꿈이 있으면 텍스트 줄 번호는 화면의 줄 기준이 되므로, 화면은 엑셀 표를 직접 쓴다.
    equal(table.lineNumbers, [1, 2, 4], '엑셀 행 번호')
  }

  // --- 엑셀 양식 생성 → 다시 읽기 왕복 ---
  {
    const blob = await buildExcelFile({
      rows: studentImportTemplateRows(),
      columnWidths: STUDENT_IMPORT_TEMPLATE_COLUMN_WIDTHS,
      sheetName: '학생 명단',
    })
    assert(blob.size > 0, '양식 파일이 비어 있지 않다')
    const buffer = await blob.arrayBuffer()
    assert(isXlsxBuffer(buffer), '양식은 xlsx 형식이다')
    const table = await readExcelTable(buffer)
    equal(table.rows, studentImportTemplateRows(), '양식을 다시 읽으면 머리글과 예시 행이 그대로다')
    equal(table.rows[1][7], '010-1234-5678', '양식의 연락처 앞자리 0이 유지된다')
    const parsed = readStudentImportTable(parsedTableToDelimitedText(table))
    assert(parsed.hasHeader, '양식 첫 줄은 머리글')
    const rows = buildStudentImportRows({
      table: parsed.table,
      hasHeader: true,
      mapping: parsed.mapping,
      existingStudents: [],
      teachers: [],
    })
    equal(rows.map((row) => row.status), ['ready', 'ready'], '양식 예시 행은 등록 가능')

    const { unzipSync, strFromU8 } = await import('fflate')
    const files = unzipSync(new Uint8Array(buffer))
    const sheetXml = strFromU8(files['xl/worksheets/sheet1.xml'])
    assert(/<cols>/.test(sheetXml) && /width="28"/.test(sheetXml), '양식에 열 너비가 들어간다')
    assert(strFromU8(files['xl/workbook.xml']).includes('학생 명단'), '시트 이름')

    const failureBlob = await buildExcelFile({
      rows: studentImportFailureRows([{ lineNumber: 3, name: '홍길동', reason: '권한, 없음' }]),
      columnWidths: [10, 14, 48],
    })
    const failureTable = await readExcelTable(await failureBlob.arrayBuffer())
    equal(failureTable.rows, [['줄 번호', '이름', '실패 사유'], ['3', '홍길동', '권한, 없음']], '실패 목록 엑셀 왕복')
  }

  // --- 잘못된 파일 ---
  {
    let message = ''
    try {
      await readExcelTable(fixture('libreoffice-roster.xls'))
    } catch (error) {
      message = error instanceof Error ? error.message : ''
    }
    assert(message.includes('엑셀 파일을 읽지 못했습니다'), '읽을 수 없는 파일은 한국어 오류')
  }

  console.log('excelTable tests passed')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
