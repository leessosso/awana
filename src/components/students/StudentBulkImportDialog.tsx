import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, FileUp, Upload } from 'lucide-react'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { Checkbox } from '../ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { decodeTableFile, missingRequiredFields, setColumnMapping } from '../../lib/tableImport'
import {
  buildExcelFile,
  downloadBlobFile,
  isLegacyXlsBuffer,
  isXlsxBuffer,
  parsedTableToDelimitedText,
  readExcelTable,
} from '../../lib/excelTable'
import type { ParsedTable } from '../../lib/tableImport'
import type { ColumnMapping } from '../../lib/tableImport'
import {
  birthDateToDate,
  buildStudentImportRows,
  defaultIncludedRows,
  mappingForHeaderChoice,
  readStudentImportParsedTable,
  readStudentImportTable,
  STUDENT_IMPORT_FIELDS,
  STUDENT_IMPORT_TEMPLATE_COLUMN_WIDTHS,
  studentImportFailureRows,
  studentImportTemplateRows,
  summarizeStudentImport,
  type StudentImportField,
  type StudentImportRow,
} from '../../lib/studentBulkImport'
import { useStudentStore } from '../../store/studentStore'
import type { BulkStudentInput } from '../../services/studentService'
import type { Student } from '../../models/Student'
import type { User } from '../../models/User'

interface StudentBulkImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  students: Student[]
  teachers: User[]
  onImported: () => void
}

interface FailureReport {
  lineNumber: number
  name: string
  reason: string
  input: BulkStudentInput
}

const CLUB_LABEL: Record<string, string> = { Sparks: 'Sparks', 'T&T': 'T&T', Trek: 'Trek' }
const TEAM_LABEL: Record<string, string> = { red: '빨강', blue: '파랑', green: '초록', yellow: '노랑' }

const selectClass =
  'h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring'

export function StudentBulkImportDialog({
  open,
  onOpenChange,
  students,
  teachers,
  onImported,
}: StudentBulkImportDialogProps) {
  const bulkCreateStudents = useStudentStore((state) => state.bulkCreateStudents)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  // 엑셀 파일에서 읽은 표. 셀 안 줄바꿈이 있어도 엑셀 행 번호를 그대로 쓰려고 텍스트로 다시 읽지 않는다.
  const [fileTable, setFileTable] = useState<ParsedTable | null>(null)
  const [headerChoice, setHeaderChoice] = useState<boolean | null>(null)
  const [mappingOverride, setMappingOverride] = useState<ColumnMapping<StudentImportField> | null>(null)
  const [includedOverride, setIncludedOverride] = useState<Set<number> | null>(null)
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [result, setResult] = useState<{ success: number; failures: FailureReport[] } | null>(null)
  const [readingFile, setReadingFile] = useState(false)
  const [loadedFileName, setLoadedFileName] = useState<string | null>(null)

  const parsed = useMemo(() => {
    if (fileTable) return readStudentImportParsedTable(fileTable)
    return text.trim() ? readStudentImportTable(text) : null
  }, [text, fileTable])
  const hasHeader = headerChoice ?? parsed?.hasHeader ?? true
  const mapping = useMemo<ColumnMapping<StudentImportField>>(() => {
    if (!parsed) return []
    const base =
      mappingOverride ??
      (headerChoice === null ? parsed.mapping : mappingForHeaderChoice(parsed.table, headerChoice))
    const count = parsed.table.rows.reduce((max, row) => Math.max(max, row.length), 0)
    // 머리글보다 칸이 많은 행이 있어도 그 열을 직접 연결할 수 있게 맞춘다.
    return Array.from({ length: Math.max(count, base.length) }, (_, index) => base[index] ?? null)
  }, [parsed, mappingOverride, headerChoice])

  const rows = useMemo<StudentImportRow[]>(() => {
    if (!parsed) return []
    return buildStudentImportRows({
      table: parsed.table,
      hasHeader,
      mapping,
      existingStudents: students,
      teachers,
    })
  }, [parsed, hasHeader, mapping, students, teachers])

  const included = includedOverride ?? defaultIncludedRows(rows)
  const summary = summarizeStudentImport(rows, included)
  const missing = parsed ? missingRequiredFields(mapping, STUDENT_IMPORT_FIELDS) : []
  const columnCount = parsed
    ? Math.max(parsed.table.rows[0]?.length ?? 0, ...parsed.table.rows.map((row) => row.length))
    : 0

  const resetAll = () => {
    setText('')
    setFileTable(null)
    setHeaderChoice(null)
    setMappingOverride(null)
    setIncludedOverride(null)
    setProgress(null)
    setResult(null)
    setLoadedFileName(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  useEffect(() => {
    if (!open) resetAll()
    // 닫힐 때만 초기화한다.
  }, [open])

  const changeText = (next: string, fileName: string | null = null) => {
    setText(next)
    setLoadedFileName(fileName)
    setFileTable(null)
    setHeaderChoice(null)
    setMappingOverride(null)
    setIncludedOverride(null)
    setResult(null)
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setReadingFile(true)
    try {
      const buffer = await file.arrayBuffer()
      if (isXlsxBuffer(buffer)) {
        const table = await readExcelTable(buffer)
        if (table.rows.length === 0) {
          notifyError('엑셀 파일의 첫 번째 시트가 비어 있습니다. 명단이 있는 시트를 첫 번째로 옮겨 주세요.')
          return
        }
        changeText(parsedTableToDelimitedText(table), file.name)
        setFileTable(table)
        notifySuccess(`'${file.name}' 파일에서 ${table.rows.length}줄을 불러왔습니다.`)
        return
      }
      if (isLegacyXlsBuffer(buffer) || /\.xls$/i.test(file.name)) {
        notifyError('예전 엑셀 형식(.xls)은 읽을 수 없습니다. 엑셀에서 .xlsx로 저장한 뒤 다시 올려 주세요.')
        return
      }
      // 예전에 쓰던 쉼표·탭 구분 파일도 그대로 읽을 수 있게 둔다.
      changeText(decodeTableFile(buffer), file.name)
    } catch (error) {
      notifyError(errorText(error, '파일을 읽지 못했습니다.'))
    } finally {
      setReadingFile(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const downloadTemplate = async () => {
    try {
      const blob = await buildExcelFile({
        rows: studentImportTemplateRows(),
        columnWidths: STUDENT_IMPORT_TEMPLATE_COLUMN_WIDTHS,
        sheetName: '학생 명단',
      })
      downloadBlobFile('학생_일괄등록_양식.xlsx', blob)
    } catch (error) {
      notifyError(errorText(error, '엑셀 양식을 만들지 못했습니다.'))
    }
  }

  const downloadFailures = async (failures: FailureReport[]) => {
    try {
      const blob = await buildExcelFile({
        rows: studentImportFailureRows(failures),
        columnWidths: [10, 14, 48],
        sheetName: '등록 실패',
      })
      downloadBlobFile('학생_일괄등록_실패.xlsx', blob)
    } catch (error) {
      notifyError(errorText(error, '실패 목록을 만들지 못했습니다.'))
    }
  }

  const toggleRow = (index: number, checked: boolean) => {
    const next = new Set(included)
    if (checked) next.add(index)
    else next.delete(index)
    setIncludedOverride(next)
  }

  const setAllSelectable = (checked: boolean) => {
    const next = new Set<number>()
    if (checked) {
      rows.forEach((row, index) => {
        if (row.status !== 'error') next.add(index)
      })
    }
    setIncludedOverride(next)
  }

  const runImport = async (inputs: BulkStudentInput[]) => {
    if (inputs.length === 0) {
      notifyError('등록할 학생이 없습니다.')
      return
    }
    setSaving(true)
    setProgress({ done: 0, total: inputs.length })
    try {
      const results = await bulkCreateStudents(inputs, (done, total) => setProgress({ done, total }))
      const byRow = new Map(inputs.map((input) => [input.rowNumber, input]))
      const failures: FailureReport[] = results
        .filter((item) => !item.ok)
        .map((item) => ({
          lineNumber: item.rowNumber,
          name: byRow.get(item.rowNumber)?.name ?? '',
          reason: item.error ?? '저장하지 못했습니다.',
          input: byRow.get(item.rowNumber)!,
        }))
      const success = results.filter((item) => item.ok).length
      setResult((prev) => ({
        success: (prev?.success ?? 0) + success,
        failures,
      }))
      if (success > 0) {
        notifySuccess(`학생 ${success}명을 등록했습니다.`)
        onImported()
      }
      if (failures.length > 0) {
        notifyError(`${failures.length}명은 등록하지 못했습니다. 아래 결과를 확인해 주세요.`)
      }
    } catch (error) {
      notifyError(errorText(error, '학생 일괄 등록에 실패했습니다.'))
    } finally {
      setSaving(false)
    }
  }

  const handleImport = () => {
    const inputs: BulkStudentInput[] = []
    rows.forEach((row, index) => {
      if (!included.has(index) || row.status === 'error' || !row.values) return
      const values = row.values
      inputs.push({
        rowNumber: row.lineNumber,
        name: values.name,
        club: values.club,
        grade: values.grade,
        gender: values.gender,
        ...(values.birthDate ? { birthDate: birthDateToDate(values.birthDate) } : {}),
        ...(values.team ? { team: values.team } : {}),
        ...(values.assignedTeacherId ? { assignedTeacherId: values.assignedTeacherId } : {}),
        ...(values.parentName ? { parentName: values.parentName } : {}),
        ...(values.parentPhone ? { parentPhone: values.parentPhone } : {}),
        ...(values.address ? { address: values.address } : {}),
        ...(values.specialNote ? { specialNote: values.specialNote } : {}),
      })
    })
    void runImport(inputs)
  }

  const headerCells = parsed && hasHeader ? parsed.table.rows[0] ?? [] : []

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return
        onOpenChange(next)
      }}
    >
      <DialogContent className="flex h-[100dvh] w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none p-0 sm:h-auto sm:max-h-[90dvh] sm:w-[calc(100%-2rem)] sm:max-w-5xl sm:rounded-lg">
        <DialogHeader className="shrink-0 border-b px-4 py-4 pr-12 text-left sm:px-6">
          <DialogTitle>학생 일괄 등록</DialogTitle>
          <DialogDescription>
            구글 시트·엑셀에서 명단을 복사해 붙여넣거나 엑셀(.xlsx) 파일을 올리면, 미리보기에서 확인한 뒤 한 번에 등록합니다.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          {result ? (
            <section className="space-y-3" aria-live="polite">
              <h3 className="text-base font-semibold">등록 결과</h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-md border p-3">
                  <p className="text-muted-foreground">성공</p>
                  <p className="text-xl font-semibold text-green-600">{result.success}명</p>
                </div>
                <div className="rounded-md border p-3">
                  <p className="text-muted-foreground">실패</p>
                  <p className="text-xl font-semibold text-red-600">{result.failures.length}명</p>
                </div>
              </div>
              {result.failures.length > 0 && (
                <ul className="space-y-2">
                  {result.failures.map((failure) => (
                    <li key={failure.lineNumber} className="rounded-md border border-red-200 bg-red-50 p-3 text-sm dark:bg-red-950/30">
                      <p className="font-medium">
                        {failure.lineNumber}번째 줄 · {failure.name || '(이름 없음)'}
                      </p>
                      <p className="break-words text-red-600">{failure.reason}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : (
            <>
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="student-bulk-text" className="text-sm font-medium">
                    1. 명단 붙여넣기
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void downloadTemplate()}
                    disabled={saving}
                  >
                    <Download className="mr-1 h-4 w-4" />
                    엑셀 양식 다운로드
                  </Button>
                </div>
                <div className="space-y-1 rounded-md bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  <p>
                    구글 시트나 엑셀에서 명단 표 범위를 드래그해 복사(<kbd className="font-sans">Ctrl+C</kbd> /{' '}
                    <kbd className="font-sans">Cmd+C</kbd>)한 뒤, 아래 칸을 누르고 붙여넣기(
                    <kbd className="font-sans">Ctrl+V</kbd> / <kbd className="font-sans">Cmd+V</kbd>) 하세요.
                  </p>
                  <p>구글 시트는 공유 설정을 바꾸지 않고 비공개 상태 그대로 복사해 붙여넣어도 바로 인식됩니다.</p>
                  <p>첫 줄에 이름·클럽·성별 같은 머리글이 있어도 괜찮고, 머리글 없이 학생 줄만 붙여넣어도 됩니다.</p>
                </div>
                <textarea
                  id="student-bulk-text"
                  value={text}
                  onChange={(event) => changeText(event.target.value)}
                  placeholder={'여기에 구글 시트·엑셀에서 복사한 명단을 붙여넣으세요.\n예) 홍길동  스팍스  남  2018-03-05  초록  김선생'}
                  className="min-h-32 w-full rounded-md border border-input bg-background p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  disabled={saving}
                />
                <p className="text-xs text-muted-foreground">
                  필수: 이름, 클럽(Sparks·T&T·Trek), 성별. 선택: 생년월일, 팀, 담당 선생님, 학부모 이름, 학부모 연락처, 주소, 특이사항.
                </p>
              </section>

              <section className="space-y-3">
                <h3 className="text-sm font-medium">또는 엑셀 파일 올리기</h3>
                <div className="flex flex-col gap-2 rounded-md border border-dashed p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    <p>
                      엑셀(.xlsx) 파일을 바로 올리거나, 구글 시트에서{' '}
                      <span className="font-medium text-foreground">파일 → 다운로드 → Microsoft Excel(.xlsx)</span>로
                      내려받은 파일을 올려 주세요.
                    </p>
                    <p>첫 번째 시트의 내용만 불러옵니다. 올린 내용은 위 붙여넣기 칸과 미리보기에 채워집니다.</p>
                    {loadedFileName && (
                      <p className="break-all font-medium text-foreground">불러온 파일: {loadedFileName}</p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full shrink-0 sm:w-auto"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={saving || readingFile}
                  >
                    <FileUp className="mr-1 h-4 w-4" />
                    {readingFile ? '파일 읽는 중...' : '엑셀 파일 선택'}
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/tab-separated-values,text/plain"
                    className="hidden"
                    onChange={(event) => {
                      void handleFile(event.target.files?.[0])
                    }}
                  />
                </div>
              </section>

              {parsed && parsed.table.rows.length > 0 && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-medium">2. 열 맞추기</h3>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={hasHeader}
                        onCheckedChange={(checked) => {
                          setHeaderChoice(checked === true)
                          setMappingOverride(null)
                          setIncludedOverride(null)
                        }}
                        disabled={saving}
                      />
                      첫 줄이 머리글입니다
                    </label>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: columnCount }, (_, columnIndex) => (
                      <label key={columnIndex} className="flex min-w-0 items-center gap-2 text-sm">
                        <span className="w-24 shrink-0 truncate text-muted-foreground" title={headerCells[columnIndex]}>
                          {hasHeader
                            ? headerCells[columnIndex] || `${columnIndex + 1}열`
                            : `${columnIndex + 1}열`}
                        </span>
                        <select
                          className={selectClass}
                          value={mapping[columnIndex] ?? ''}
                          disabled={saving}
                          onChange={(event) => {
                            const value = event.target.value
                            setMappingOverride(
                              setColumnMapping(
                                mapping,
                                columnIndex,
                                value ? (value as StudentImportField) : null,
                              ),
                            )
                            setIncludedOverride(null)
                          }}
                        >
                          <option value="">사용 안 함</option>
                          {STUDENT_IMPORT_FIELDS.map((field) => (
                            <option key={field.key} value={field.key}>
                              {field.label}
                              {field.required ? ' *' : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                  {missing.length > 0 && (
                    <p className="text-sm text-red-600">
                      필수 열이 연결되지 않았습니다: {missing.map((field) => field.label).join(', ')}
                    </p>
                  )}
                </section>
              )}

              {rows.length > 0 && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-medium">3. 미리보기</h3>
                    <div className="flex gap-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setAllSelectable(true)} disabled={saving}>
                        가능한 행 모두 선택
                      </Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setAllSelectable(false)} disabled={saving}>
                        모두 해제
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                    <SummaryTile label="전체" value={summary.total} />
                    <SummaryTile label="등록 예정" value={summary.planned} tone="text-green-600" />
                    <SummaryTile label="중복 제외" value={summary.duplicateExcluded} tone="text-amber-600" />
                    <SummaryTile label="오류" value={summary.errors} tone="text-red-600" />
                  </div>
                  {summary.excluded > 0 && (
                    <p className="text-xs text-muted-foreground">직접 제외한 행 {summary.excluded}개</p>
                  )}

                  {/* 데스크톱 표 */}
                  <div className="hidden overflow-x-auto rounded-md border md:block">
                    <table className="w-full min-w-[760px] text-left text-sm">
                      <thead className="bg-muted text-xs">
                        <tr>
                          <th className="p-2">포함</th>
                          <th className="p-2">줄</th>
                          <th className="p-2">이름</th>
                          <th className="p-2">클럽</th>
                          <th className="p-2">성별</th>
                          <th className="p-2">생년월일</th>
                          <th className="p-2">팀</th>
                          <th className="p-2">담당 선생님</th>
                          <th className="p-2">상태</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row, index) => (
                          <tr key={`${row.lineNumber}-${index}`} className="border-t align-top">
                            <td className="p-2">
                              <Checkbox
                                checked={included.has(index) && row.status !== 'error'}
                                disabled={row.status === 'error' || saving}
                                onCheckedChange={(checked) => toggleRow(index, checked === true)}
                                aria-label={`${row.lineNumber}번째 줄 포함`}
                              />
                            </td>
                            <td className="p-2 text-muted-foreground">{row.lineNumber}</td>
                            <td className="p-2 font-medium">{row.values?.name ?? row.raw.name ?? ''}</td>
                            <td className="p-2">{row.values ? CLUB_LABEL[row.values.club] : row.raw.club ?? ''}</td>
                            <td className="p-2">
                              {row.values ? (row.values.gender === 'male' ? '남' : '여') : row.raw.gender ?? ''}
                            </td>
                            <td className="p-2 whitespace-nowrap">{row.values?.birthDate ?? row.raw.birthDate ?? ''}</td>
                            <td className="p-2">{row.values?.team ? TEAM_LABEL[row.values.team] : row.raw.team ?? ''}</td>
                            <td className="p-2">{row.assignedTeacherName ?? row.raw.assignedTeacher ?? ''}</td>
                            <td className="p-2">
                              <RowStatus row={row} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* 모바일 카드 */}
                  <ul className="space-y-2 md:hidden">
                    {rows.map((row, index) => (
                      <li
                        key={`m-${row.lineNumber}-${index}`}
                        className={`rounded-md border p-3 ${
                          row.status === 'error'
                            ? 'border-red-200'
                            : row.status === 'duplicate'
                              ? 'border-amber-200'
                              : ''
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <Checkbox
                            className="mt-1"
                            checked={included.has(index) && row.status !== 'error'}
                            disabled={row.status === 'error' || saving}
                            onCheckedChange={(checked) => toggleRow(index, checked === true)}
                            aria-label={`${row.lineNumber}번째 줄 포함`}
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{row.values?.name ?? row.raw.name ?? '(이름 없음)'}</span>
                              <span className="text-xs text-muted-foreground">{row.lineNumber}번째 줄</span>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {[
                                row.values ? CLUB_LABEL[row.values.club] : row.raw.club,
                                row.values ? (row.values.gender === 'male' ? '남' : '여') : row.raw.gender,
                                row.values?.birthDate ?? row.raw.birthDate,
                                row.values?.team ? TEAM_LABEL[row.values.team] : row.raw.team,
                                row.assignedTeacherName ?? row.raw.assignedTeacher,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                            <RowStatus row={row} />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {saving && progress && (
                <section className="space-y-1" aria-live="polite">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    저장 중 {progress.done} / {progress.total}
                  </p>
                </section>
              )}
            </>
          )}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
          {result ? (
            <>
              {result.failures.length > 0 && (
                <>
                  <Button type="button" variant="outline" onClick={() => void downloadFailures(result.failures)}>
                    <Download className="mr-1 h-4 w-4" />
                    실패 행 엑셀 다운로드
                  </Button>
                  <Button
                    type="button"
                    onClick={() => void runImport(result.failures.map((failure) => failure.input))}
                    disabled={saving}
                  >
                    실패 행만 다시 시도
                  </Button>
                </>
              )}
              <Button type="button" variant={result.failures.length > 0 ? 'outline' : 'default'} onClick={() => onOpenChange(false)}>
                닫기
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
                취소
              </Button>
              <Button
                type="button"
                onClick={handleImport}
                disabled={saving || summary.planned === 0 || missing.length > 0}
              >
                <Upload className="mr-1 h-4 w-4" />
                {saving ? '등록 중...' : `${summary.planned}명 등록`}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function SummaryTile({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-md border p-2 text-center">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-semibold ${tone ?? ''}`}>{value}</p>
    </div>
  )
}

function RowStatus({ row }: { row: StudentImportRow }) {
  return (
    <div className="space-y-1">
      {row.status === 'error' ? (
        <Badge variant="destructive">오류</Badge>
      ) : row.status === 'duplicate' ? (
        <Badge variant="outline" className="border-amber-400 text-amber-700">
          중복 의심
        </Badge>
      ) : (
        <Badge variant="secondary">등록 가능</Badge>
      )}
      {row.errors.map((message) => (
        <p key={message} className="break-words text-xs text-red-600">
          {message}
        </p>
      ))}
      {row.warnings.map((message) => (
        <p key={message} className="break-words text-xs text-amber-700">
          {message}
        </p>
      ))}
    </div>
  )
}
