import { useState, useEffect, useMemo } from 'react'
import type {
  ParentRelation,
  SparksAgeBand,
  StudentFormData,
  Student,
} from '../../models/Student'
import type { User } from '../../models/User'
import { Club, CLUB_OPTIONS } from '../../constants/clubs'
import { TEACHER_TEAM_OPTIONS } from '../../constants/teacherAssignment'
import type { TeacherTeam } from '../../models/User'
import { teamColors } from '../../models/GameTimeScore'

// 클럽별 기본 학년 매핑
const CLUB_TO_GRADE_MAP: Record<Club, number> = {
  [Club.SPARKS]: 2, // 7세~2학년
  [Club.TNT]: 3, // 3~6학년
  [Club.TREK]: 4, // 중등부
}
import { useAuthStore } from '../../store/authStore'
import * as userService from '../../services/userService'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { getPrivateProfile } from '../../services/studentPrivateService'
import { ProfilePhotoEditor } from '../photos/ProfilePhotoEditor'

interface StudentFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (formData: StudentFormData) => Promise<void>
  isLoading?: boolean
  student?: Student // 수정할 학생 데이터 (선택사항)
  readOnly?: boolean
}

export function StudentFormDialog({
  open,
  onOpenChange,
  onSubmit,
  isLoading = false,
  student,
  readOnly = false,
}: StudentFormDialogProps) {
  const { user } = useAuthStore()
  const [teachers, setTeachers] = useState<User[]>([])
  const [privateReady, setPrivateReady] = useState(true)
  const [studentForm, setStudentForm] = useState<StudentFormData>({
    name: '',
    club: Club.SPARKS,
    grade: 2,
    gender: 'male',
    birthDate: undefined,
    assignedTeacherId: undefined,
    team: undefined,
    parentName: '',
    parentPhone: '',
    address: '',
    visitNote: '',
    specialNote: '',
    churchName: '',
    postalCode: '',
    email: '',
    homePhone: '',
    studentPhone: '',
    referrer: '',
    futureHope: '',
  })

  // 선생님 목록 가져오기
  useEffect(() => {
    const fetchTeachers = async () => {
      if (!user) return
      try {
        const teacherList = await userService.getTeachers()
        setTeachers(teacherList)
      } catch (error) {
        console.error('선생님 목록 가져오기 실패:', error)
      }
    }
    fetchTeachers()
  }, [user])

  // 수정 모드인지 확인
  const isEditMode = !!student

  const filteredTeachers = useMemo(() => {
    return teachers.filter((teacher) => teacher.program === studentForm.club)
  }, [teachers, studentForm.club])

  useEffect(() => {
    if (!studentForm.assignedTeacherId) return

    const hasAssignedTeacherInClub = filteredTeachers.some(
      (teacher) => teacher.uid === studentForm.assignedTeacherId,
    )

    if (hasAssignedTeacherInClub) return

    setStudentForm((prev) => ({
      ...prev,
      assignedTeacherId: undefined,
    }))
  }, [filteredTeachers, studentForm.assignedTeacherId])

  // 다이얼로그가 열릴 때 학생 데이터로 폼 초기화
  useEffect(() => {
    if (open) {
      if (student) {
        // 수정 모드: 기존 학생 데이터로 초기화
        setStudentForm({
          name: student.name,
          club: student.club,
          grade: student.grade,
          gender: student.gender,
          birthDate: student.birthDate,
          assignedTeacherId: student.assignedTeacherId,
          team: student.team,
          parentName: student.parentName || '',
          parentPhone: student.parentPhone || '',
          address: student.address || '',
          visitNote: student.visitNote || '',
          specialNote: student.specialNote || '',
          churchName: student.churchName || '',
          postalCode: student.postalCode || '',
          parentRelation: student.parentRelation,
          email: student.email || '',
          homePhone: student.homePhone || '',
          studentPhone: student.studentPhone || '',
          referrer: student.referrer || '',
          futureHope: student.futureHope || '',
          clubRegisteredDate: student.clubRegisteredDate,
          sparksAgeBand: student.sparksAgeBand,
        })
      } else {
        // 추가 모드: 빈 폼으로 초기화
        setStudentForm({
          name: '',
          club: Club.SPARKS,
          grade: CLUB_TO_GRADE_MAP[Club.SPARKS],
          gender: 'male',
          birthDate: undefined,
          assignedTeacherId: undefined,
          team: undefined,
          parentName: '',
          parentPhone: '',
          address: '',
          visitNote: '',
          specialNote: '',
          churchName: '',
          postalCode: '',
          email: '',
          homePhone: '',
          studentPhone: '',
          referrer: '',
          futureHope: '',
        })
      }
    }
  }, [open, student])

  useEffect(() => {
    if (!open || !student?.id) {
      setPrivateReady(true)
      return
    }
    let cancelled = false
    setPrivateReady(false)
    getPrivateProfile(student.id)
      .then((profile) => {
        if (cancelled) return
        setStudentForm((prev) => ({
          ...prev,
          address: profile?.address ?? prev.address,
          specialNote: profile?.specialNote ?? prev.specialNote,
        }))
      })
      .catch(() => {
        // 이전 학생 문서에 남아 있는 값을 그대로 보여 준다.
      })
      .finally(() => {
        if (!cancelled) setPrivateReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [open, student?.id])

  // 다이얼로그가 닫힐 때 폼 초기화
  const handleClose = (open: boolean) => {
    if (!open) {
      setStudentForm({
        name: '',
        club: Club.SPARKS,
        grade: CLUB_TO_GRADE_MAP[Club.SPARKS],
        gender: 'male',
        birthDate: undefined,
        assignedTeacherId: undefined,
        team: undefined,
        parentName: '',
        parentPhone: '',
        address: '',
        visitNote: '',
        specialNote: '',
        churchName: '',
        postalCode: '',
        email: '',
        homePhone: '',
        studentPhone: '',
        referrer: '',
        futureHope: '',
      })
    }
    onOpenChange(open)
  }

  const handleSubmit = async () => {
    if (!studentForm.name.trim()) {
      notifyError('이름을 입력해주세요.')
      return
    }
    if (!privateReady) return

    try {
      const payload = { ...studentForm }
      delete payload.visitNote
      await onSubmit(payload)
      notifySuccess(
        isEditMode ? '학생 정보를 저장했습니다.' : '학생을 등록했습니다.',
      )
      handleClose(false)
    } catch (error) {
      notifyError(
        errorText(
          error,
          isEditMode
            ? '학생 정보를 저장하지 못했습니다.'
            : '학생을 등록하지 못했습니다.',
        ),
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {readOnly ? '학생 정보' : isEditMode ? '학생 정보 수정' : '학생 추가'}
          </DialogTitle>
          <DialogDescription>
            {readOnly
              ? '등록된 학생 정보입니다. 추가와 수정은 관리자, 임원, 운영 선생님만 할 수 있습니다.'
              : isEditMode
                ? '학생 정보를 수정합니다.'
                : '새로운 학생을 등록합니다.'}
          </DialogDescription>
        </DialogHeader>

        {student ? (
          <ProfilePhotoEditor kind="student" id={student.id} name={student.name} />
        ) : null}

        <fieldset disabled={readOnly} className="min-w-0 space-y-4 border-0 p-0">
          {/* 이름 */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              이름 <span className="text-red-500">*</span>
            </label>
            <Input
              value={studentForm.name}
              onChange={(e) =>
                setStudentForm({ ...studentForm, name: e.target.value })
              }
              placeholder="학생 이름을 입력하세요"
              required
            />
          </div>

          {/* 클럽 */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              클럽 <span className="text-red-500">*</span>
            </label>
            <Select
              value={studentForm.club}
              onValueChange={(value) => {
                const selectedClub = value as Club
                setStudentForm({
                  ...studentForm,
                  club: selectedClub,
                  grade: CLUB_TO_GRADE_MAP[selectedClub],
                })
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="클럽을 선택하세요" />
              </SelectTrigger>
              <SelectContent>
                {CLUB_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">
              선택된 클럽에 따라 학년이 자동으로 설정됩니다.
            </p>
          </div>

          {/* 성별 */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              성별 <span className="text-red-500">*</span>
            </label>
            <Select
              value={studentForm.gender}
              onValueChange={(value) =>
                setStudentForm({
                  ...studentForm,
                  gender: value as 'male' | 'female',
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="성별을 선택하세요" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="male">남자</SelectItem>
                <SelectItem value="female">여자</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* 생년월일 */}
          <div>
            <label className="text-sm font-medium mb-2 block">생년월일</label>
            <Input
              type="date"
              value={
                studentForm.birthDate
                  ? new Date(studentForm.birthDate).toISOString().split('T')[0]
                  : ''
              }
              onChange={(e) =>
                setStudentForm({
                  ...studentForm,
                  birthDate: e.target.value
                    ? new Date(e.target.value)
                    : undefined,
                })
              }
              style={{ colorScheme: 'light dark' }}
            />
          </div>

          {/* 담당 선생님 */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              담당 선생님
            </label>
            <Select
              value={studentForm.assignedTeacherId || 'none'}
              onValueChange={(value) =>
                setStudentForm({
                  ...studentForm,
                  assignedTeacherId: value === 'none' ? undefined : value,
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="담당 선생님을 선택하세요 (선택사항)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">미배정</SelectItem>
                {filteredTeachers.map((teacher) => (
                  <SelectItem key={teacher.uid} value={teacher.uid}>
                    {teacher.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {filteredTeachers.length === 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                선택된 클럽에 배정된 선생님이 없습니다.
              </p>
            )}
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">팀 색깔</label>
            <Select
              value={studentForm.team || 'none'}
              onValueChange={(value) =>
                setStudentForm({
                  ...studentForm,
                  team: value === 'none' ? undefined : (value as TeacherTeam),
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="팀 색깔을 선택하세요" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">담당 선생님 팀</SelectItem>
                {TEACHER_TEAM_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={`inline-block h-2.5 w-2.5 rounded-full ${teamColors[option.value].bgColor}`}
                      />
                      {option.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">
              초록, 노랑, 파랑, 빨강 중 하나를 고릅니다. 비워 두면 담당 선생님
              팀 색깔을 따릅니다.
            </p>
          </div>

          {/* 학부모 이름 */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              학부모 이름
            </label>
            <Input
              value={studentForm.parentName || ''}
              onChange={(e) =>
                setStudentForm({
                  ...studentForm,
                  parentName: e.target.value || undefined,
                })
              }
              placeholder="학부모 이름을 입력하세요"
            />
          </div>

          {/* 학부모 연락처 */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              학부모 연락처
            </label>
            <Input
              type="tel"
              value={studentForm.parentPhone || ''}
              onChange={(e) =>
                setStudentForm({
                  ...studentForm,
                  parentPhone: e.target.value || undefined,
                })
              }
              placeholder="학부모 연락처를 입력하세요"
            />
          </div>

          {/* 주소 */}
          <div>
            <label className="text-sm font-medium mb-2 block">주소</label>
            <Input
              value={studentForm.address || ''}
              onChange={(e) =>
                setStudentForm({
                  ...studentForm,
                  address: e.target.value,
                })
              }
              placeholder="주소를 입력하세요"
            />
          </div>

          <details className="rounded-md border px-3 py-2">
            <summary className="cursor-pointer text-sm font-medium">
              성취기록카드에 인쇄할 정보
            </summary>
            <div className="mt-3 space-y-3">
              <Input
                value={studentForm.churchName || ''}
                placeholder="출석교회 (비우면 등촌교회)"
                onChange={(e) =>
                  setStudentForm({ ...studentForm, churchName: e.target.value })
                }
              />
              <Input
                value={studentForm.postalCode || ''}
                placeholder="우편번호"
                onChange={(e) =>
                  setStudentForm({ ...studentForm, postalCode: e.target.value })
                }
              />
              <Select
                value={studentForm.parentRelation || 'other'}
                onValueChange={(value) =>
                  setStudentForm({
                    ...studentForm,
                    parentRelation: value as ParentRelation,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="보호자 관계" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="father">부</SelectItem>
                  <SelectItem value="mother">모</SelectItem>
                  <SelectItem value="other">기타</SelectItem>
                </SelectContent>
              </Select>
              <Input
                value={studentForm.homePhone || ''}
                placeholder="집 전화번호"
                onChange={(e) =>
                  setStudentForm({ ...studentForm, homePhone: e.target.value })
                }
              />
              <Input
                value={studentForm.studentPhone || ''}
                placeholder="학생 휴대폰"
                onChange={(e) =>
                  setStudentForm({ ...studentForm, studentPhone: e.target.value })
                }
              />
              <Input
                value={studentForm.email || ''}
                placeholder="이메일"
                onChange={(e) =>
                  setStudentForm({ ...studentForm, email: e.target.value })
                }
              />
              <Input
                value={studentForm.referrer || ''}
                placeholder="인도자"
                onChange={(e) =>
                  setStudentForm({ ...studentForm, referrer: e.target.value })
                }
              />
              <Input
                value={studentForm.futureHope || ''}
                placeholder="장래 희망"
                onChange={(e) =>
                  setStudentForm({ ...studentForm, futureHope: e.target.value })
                }
              />
              <Input
                type="date"
                value={
                  studentForm.clubRegisteredDate
                    ? new Date(studentForm.clubRegisteredDate)
                        .toISOString()
                        .split('T')[0]
                    : ''
                }
                onChange={(e) =>
                  setStudentForm({
                    ...studentForm,
                    clubRegisteredDate: e.target.value
                      ? new Date(e.target.value)
                      : undefined,
                  })
                }
              />
              {studentForm.club === Club.SPARKS && (
                <Select
                  value={studentForm.sparksAgeBand || 'none'}
                  onValueChange={(value) =>
                    setStudentForm({
                      ...studentForm,
                      sparksAgeBand:
                        value === 'none' ? undefined : (value as SparksAgeBand),
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="출석 칸" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">출석 칸 미정</SelectItem>
                    <SelectItem value="age7">7세 칸</SelectItem>
                    <SelectItem value="grade1">1학년 칸</SelectItem>
                    <SelectItem value="grade2">2학년 칸</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
          </details>

          {isEditMode ? (
            <p className="text-sm text-muted-foreground">
              심방 기록은 학생 정보 화면에서 이어서 남깁니다. 주소와 특이사항은 선생님만 봅니다.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              주소와 특이사항은 학생 문서와 따로 저장되어 학부모에게 보이지 않습니다.
            </p>
          )}

          <div>
            <label className="text-sm font-medium mb-2 block">특이사항</label>
            <textarea
              value={studentForm.specialNote || ''}
              onChange={(e) =>
                setStudentForm({
                  ...studentForm,
                  specialNote: e.target.value,
                })
              }
              rows={3}
              placeholder="알아두면 좋은 점을 적어 두세요"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
        </fieldset>

        <div className="flex justify-end gap-3 mt-6">
          <Button variant="outline" onClick={() => handleClose(false)}>
            {readOnly ? '닫기' : '취소'}
          </Button>
          {readOnly ? null : (
            <Button
              onClick={handleSubmit}
              disabled={isLoading || !privateReady || !studentForm.name.trim()}
            >
              {isLoading
                ? isEditMode
                  ? '수정 중...'
                  : '등록 중...'
                : isEditMode
                  ? '수정하기'
                  : '등록하기'}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
