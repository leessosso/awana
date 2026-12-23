import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CLUB_OPTIONS } from '../../constants/clubs'
import { getTeacherTeamLabel } from '../../constants/teacherAssignment'
import { Button } from '../../components/ui/Button'
import { PageTitle, SectionHeading } from '../../components/ui/PageTitle'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import type { Student } from '../../models/Student'
import type { StudentPrivateProfile, VisitRecord } from '../../models/VisitRecord'
import type { User } from '../../models/User'
import { koreanDateKey } from '../../utils/date'
import { formatDate } from '../../utils/date'
import { canEditVisitRecord, canManageStudents, canWriteVisitRecord } from '../../utils/permissions'
import { resolveStudentTeam } from '../../utils/studentTeam'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { ProfilePhotoEditor } from '../../components/photos/ProfilePhotoEditor'
import {
  createVisitRecord,
  deleteVisitRecord,
  updateVisitRecord,
} from '../../services/studentPrivateService'

const TARGET_PRESETS = ['학생', '부모', '가족'] as const

interface StudentInfoViewProps {
  student: Student
  profile: StudentPrivateProfile | null
  records: VisitRecord[]
  teachers: User[]
  user: User | null
  onRecordsChange: (records: VisitRecord[]) => void
  onEdit?: () => void
}

function display(value?: string) {
  const text = value?.trim()
  return text ? text : '없음'
}

function clubLabel(club: string) {
  return CLUB_OPTIONS.find((option) => option.value === club)?.label || club
}

export function StudentInfoView({
  student,
  profile,
  records,
  teachers,
  user,
  onRecordsChange,
  onEdit,
}: StudentInfoViewProps) {
  const canEditProfile = canManageStudents(user)
  const canAddRecord = canWriteVisitRecord(user)
  const address = profile?.address ?? student.address
  const specialNote = profile?.specialNote ?? student.specialNote
  const team = resolveStudentTeam(student, teachers)
  const teacherName =
    teachers.find((teacher) => teacher.uid === student.assignedTeacherId)?.displayName || '미배정'

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-3">
          <p className="text-sm text-muted-foreground">
            <Link to="/students" className="underline-offset-4 hover:underline">
              학생 관리
            </Link>
          </p>
          <ProfilePhotoEditor kind="student" id={student.id} name={student.name} />
          <div className="min-w-0">
            <PageTitle>{student.name}</PageTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {clubLabel(student.club)}
              {team ? ` · ${getTeacherTeamLabel(team)}` : ''} · 담당 {teacherName}
            </p>
          </div>
        </div>
        {canEditProfile && onEdit ? (
          <Button type="button" variant="outline" className="h-11" onClick={onEdit}>
            기본·가족 정보 수정
          </Button>
        ) : null}
      </div>

      <section className="space-y-3">
        <SectionHeading>기본 정보</SectionHeading>
        <Card>
          <CardContent className="grid gap-3 p-4 sm:grid-cols-2 sm:p-6">
            <InfoItem label="이름" value={student.name} />
            <InfoItem label="클럽" value={clubLabel(student.club)} />
            <InfoItem label="성별" value={student.gender === 'male' ? '남자' : '여자'} />
            <InfoItem label="학년" value={student.grade ? `${student.grade}` : '없음'} />
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3">
        <SectionHeading>가족 정보</SectionHeading>
        <Card>
          <CardContent className="grid gap-3 p-4 sm:grid-cols-2 sm:p-6">
            <InfoItem label="보호자 이름" value={display(student.parentName)} />
            <InfoItem label="보호자 연락처" value={display(student.parentPhone)} />
            <InfoItem label="생년월일" value={student.birthDate ? formatDate(student.birthDate) : '없음'} />
            <InfoItem label="주소" value={display(address)} />
          </CardContent>
        </Card>
        {canEditProfile ? null : (
          <p className="text-sm text-muted-foreground">
            기본 정보와 가족 정보는 관리자, 임원, 운영 선생님만 수정합니다.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <SectionHeading>특이사항</SectionHeading>
        <Card>
          <CardContent className="p-4 text-sm whitespace-pre-wrap sm:p-6">
            {specialNote?.trim() ? specialNote : '등록된 특이사항이 없습니다.'}
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3">
        <SectionHeading>심방 기록</SectionHeading>
        {student.visitNote?.trim() ? (
          <Card>
            <CardHeader className="p-4 pb-0 sm:p-6 sm:pb-0">
              <CardTitle>이전 메모</CardTitle>
            </CardHeader>
            <CardContent className="p-4 text-sm whitespace-pre-wrap sm:p-6">
              {student.visitNote}
            </CardContent>
          </Card>
        ) : null}
        {canAddRecord && user ? (
          <VisitRecordForm
            studentId={student.id}
            user={user}
            onCreated={(record) => onRecordsChange([record, ...records])}
          />
        ) : null}
        {records.length === 0 ? (
          <Card>
            <CardContent className="p-4 text-sm text-muted-foreground sm:p-6">
              아직 심방 기록이 없습니다.
            </CardContent>
          </Card>
        ) : (
          <ul className="space-y-3">
            {records.map((record) => (
              <li key={record.id}>
                <VisitRecordItem
                  studentId={student.id}
                  record={record}
                  canEdit={canEditVisitRecord(user, record.authorUid)}
                  onChanged={(next) =>
                    onRecordsChange(
                      records
                        .map((item) => (item.id === next.id ? next : item))
                        .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime()),
                    )
                  }
                  onDeleted={() =>
                    onRecordsChange(records.filter((item) => item.id !== record.id))
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 whitespace-pre-wrap">{value}</p>
    </div>
  )
}

function VisitRecordForm({
  studentId,
  user,
  onCreated,
}: {
  studentId: string
  user: User
  onCreated: (record: VisitRecord) => void
}) {
  const [targetChoice, setTargetChoice] = useState<(typeof TARGET_PRESETS)[number] | 'custom'>('학생')
  const [customTarget, setCustomTarget] = useState('')
  const [date, setDate] = useState(koreanDateKey())
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)

  const target = targetChoice === 'custom' ? customTarget : targetChoice

  const handleSubmit = async () => {
    setSaving(true)
    try {
      const id = await createVisitRecord(studentId, {
        target,
        date,
        content,
        authorUid: user.uid,
        authorName: user.displayName || '선생님',
      })
      const now = new Date()
      onCreated({
        id,
        target: target.trim(),
        date,
        content: content.trim(),
        authorUid: user.uid,
        authorName: user.displayName || '선생님',
        createdAt: now,
        updatedAt: now,
      })
      setContent('')
      setCustomTarget('')
      setTargetChoice('학생')
      setDate(koreanDateKey())
      notifySuccess('심방 기록을 추가했습니다.')
    } catch (error) {
      notifyError(errorText(error, '심방 기록을 추가하지 못했습니다.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader className="p-4 sm:p-6">
        <CardTitle>기록 추가</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="font-medium">대상</span>
            <select
              className="h-11 w-full rounded-md border border-border bg-background px-3"
              value={targetChoice}
              onChange={(event) =>
                setTargetChoice(event.target.value as (typeof TARGET_PRESETS)[number] | 'custom')
              }
            >
              {TARGET_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
              <option value="custom">직접 입력</option>
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">날짜</span>
            <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
        </div>
        {targetChoice === 'custom' ? (
          <Input
            value={customTarget}
            placeholder="대상을 입력하세요"
            onChange={(event) => setCustomTarget(event.target.value)}
          />
        ) : null}
        <textarea
          value={content}
          rows={4}
          placeholder="심방할 때 나눈 내용을 적어 주세요"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          onChange={(event) => setContent(event.target.value)}
        />
        <div className="flex justify-end">
          <Button type="button" className="h-11" disabled={saving} onClick={() => void handleSubmit()}>
            {saving ? '저장 중...' : '기록 추가'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function VisitRecordItem({
  studentId,
  record,
  canEdit,
  onChanged,
  onDeleted,
}: {
  studentId: string
  record: VisitRecord
  canEdit: boolean
  onChanged: (record: VisitRecord) => void
  onDeleted: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [target, setTarget] = useState(record.target)
  const [date, setDate] = useState(record.date)
  const [content, setContent] = useState(record.content)
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateVisitRecord(studentId, record.id, { target, date, content })
      onChanged({
        ...record,
        target: target.trim(),
        date,
        content: content.trim(),
        updatedAt: new Date(),
      })
      setEditing(false)
      notifySuccess('심방 기록을 수정했습니다.')
    } catch (error) {
      notifyError(errorText(error, '심방 기록을 수정하지 못했습니다.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('이 심방 기록을 삭제할까요?')) return
    setSaving(true)
    try {
      await deleteVisitRecord(studentId, record.id)
      onDeleted()
      notifySuccess('심방 기록을 삭제했습니다.')
    } catch (error) {
      notifyError(errorText(error, '심방 기록을 삭제하지 못했습니다.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-4 sm:p-6">
        {editing ? (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input value={target} onChange={(event) => setTarget(event.target.value)} />
              <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </div>
            <textarea
              value={content}
              rows={4}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              onChange={(event) => setContent(event.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" className="h-11" onClick={() => setEditing(false)}>
                취소
              </Button>
              <Button type="button" className="h-11" disabled={saving} onClick={() => void handleSave()}>
                저장
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-medium">
                {record.target} · {record.date}
              </p>
              <p className="text-sm text-muted-foreground">{record.authorName}</p>
            </div>
            <p className="whitespace-pre-wrap text-sm">{record.content}</p>
            {canEdit ? (
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" className="h-11" onClick={() => setEditing(true)}>
                  수정
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  disabled={saving}
                  onClick={() => void handleDelete()}
                >
                  삭제
                </Button>
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}
