import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '../components/ui/Card'
import { ThemeSelector } from '../components/ui/ThemeSelector'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Alert, AlertDescription } from '../components/ui/Alert'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select'
import { useAuthStore } from '../store/authStore'
import * as userService from '../services/userService'
import { createTeacherAccount } from '../services/teacherAccountService'
import { updateCurrentUserPassword } from '../services/authService'
import type { User } from '../models/User'
import {
  OfficerPosition,
  TeacherPosition,
  type TeacherProgram,
  type TeacherTeam,
} from '../models/User'
import {
  TEACHER_POSITIONS,
  getPositionLabel,
} from '../constants/teacherPositions'
import {
  TEACHER_PROGRAM_OPTIONS,
  TEACHER_TEAM_OPTIONS,
  getTeacherProgramLabel,
  getTeacherTeamLabel,
} from '../constants/teacherAssignment'
import {
  canAssignAdmin,
  canChangeUserActive,
  canCreateTeacherAccount,
  canDeleteUser,
  canManageUsers,
  canReviewParentLinks,
  isAccountActive,
  isActiveAdmin,
  isAdmin,
  isParent,
} from '../utils/permissions'
import {
  NO_OFFICER_POSITION,
  OFFICER_POSITIONS,
  getOfficerPositionLabel,
} from '../constants/officerPositions'
import { normalizeLoginInput } from '../utils/loginIdentity'
import { errorText, notifyError, notifySuccess } from '../lib/notify'
import { ParentLinksSection } from './parents/ParentLinksPage'
import { ProfilePhotoEditor } from '../components/photos/ProfilePhotoEditor'

const INITIAL_TEACHER_PASSWORD = '123456'
const DEFAULT_TEACHER_PROGRAM: TeacherProgram = 'Sparks'
const DEFAULT_TEACHER_TEAM: TeacherTeam = 'yellow'

type AccountFilter = 'all' | 'teacher' | 'parent' | 'inactive'

type TeacherAssignmentDraft = {
  position: TeacherPosition
  program?: TeacherProgram
  team?: TeacherTeam
  headTeacherId?: string
}

/** 드롭다운에서 고른 소속이 저장된 값과 다른지 확인한다. */
function isAssignmentChanged(
  teacher: User,
  draft: TeacherAssignmentDraft | undefined,
) {
  if (!draft) return false
  const savedPosition = teacher.position || TeacherPosition.ASSISTANT
  if (draft.position !== savedPosition) return true
  if (draft.position === TeacherPosition.OPERATIONS_TEACHER) return false
  if ((draft.program ?? null) !== (teacher.program ?? null)) return true
  if ((draft.team ?? null) !== (teacher.team ?? null)) return true
  if (draft.position === TeacherPosition.ASSISTANT) {
    return (draft.headTeacherId ?? null) !== (teacher.headTeacherId ?? null)
  }
  return false
}

const ACCOUNT_FILTERS: { value: AccountFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'teacher', label: '선생님' },
  { value: 'parent', label: '학부모' },
  { value: 'inactive', label: '비활성' },
]

function FlagToggle({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
      <span className="text-sm font-medium">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full ${checked ? 'bg-primary' : 'bg-muted-foreground/30'} disabled:opacity-40`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-background shadow ${checked ? 'left-5' : 'left-0.5'}`}
        />
      </button>
    </div>
  )
}

export default function SettingsPage() {
  const { user, updateUser } = useAuthStore()
  const [teachers, setTeachers] = useState<User[]>([])
  const [isLoadingTeachers, setIsLoadingTeachers] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordSuccessMessage, setPasswordSuccessMessage] = useState<
    string | null
  >(null)

  const [displayName, setDisplayName] = useState('')
  const [initialPassword, setInitialPassword] = useState(INITIAL_TEACHER_PASSWORD)
  const [createOfficer, setCreateOfficer] = useState(NO_OFFICER_POSITION)
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('all')
  const [savingFlagId, setSavingFlagId] = useState<string | null>(null)
  const [accountToDelete, setAccountToDelete] = useState<User | null>(null)
  const [isDeletingAccount, setIsDeletingAccount] = useState(false)
  const [headTeachers, setHeadTeachers] = useState<User[]>([])
  const [position, setPosition] = useState<TeacherPosition>(
    TeacherPosition.ASSISTANT,
  )
  const [program, setProgram] = useState<TeacherProgram | ''>(
    DEFAULT_TEACHER_PROGRAM,
  )
  const [team, setTeam] = useState<TeacherTeam | ''>(DEFAULT_TEACHER_TEAM)
  const [headTeacherId, setHeadTeacherId] = useState('')
  const [isSavingTeacherId, setIsSavingTeacherId] = useState<string | null>(
    null,
  )
  const [officerDrafts, setOfficerDrafts] = useState<Record<string, string>>({})
  const [savingOfficerId, setSavingOfficerId] = useState<string | null>(null)
  const [editingAssignments, setEditingAssignments] = useState<
    Record<string, TeacherAssignmentDraft>
  >({})
  const [expandedTeacherIds, setExpandedTeacherIds] = useState<
    Record<string, boolean>
  >({})
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')

  const isUserManager = canManageUsers(user)
  const canReviewParents = canReviewParentLinks(user)
  const isSiteAdmin = isAdmin(user)
  const canCreateTeacher = canCreateTeacherAccount(user)
  const canRenderTeacherSettings = isUserManager || canCreateTeacher
  const previewLoginId = normalizeLoginInput(displayName)
  const headTeacherOptions = headTeachers
  const visibleAccounts = teachers.filter((account) => {
    if (accountFilter === 'inactive') return !isAccountActive(account)
    if (accountFilter === 'parent') return isParent(account)
    if (accountFilter === 'teacher') return !isParent(account)
    return true
  })
  const activeAdminCount = teachers.filter((account) => isActiveAdmin(account)).length

  const loadTeachers = useCallback(async () => {
    if (!canRenderTeacherSettings) {
      return
    }

    setIsLoadingTeachers(true)
    try {
      const [teacherList, selectableTeachers] = await Promise.all([
        isUserManager ? userService.getManagedUsers() : Promise.resolve([]),
        userService.getTeachers(),
      ])
      setHeadTeachers(
        selectableTeachers.filter(
          (teacher) => teacher.position === TeacherPosition.HEAD_TEACHER,
        ),
      )
      setTeachers(teacherList)
      setOfficerDrafts(
        teacherList.reduce(
          (acc, teacher) => ({
            ...acc,
            [teacher.uid]: teacher.officerPosition || NO_OFFICER_POSITION,
          }),
          {} as Record<string, string>,
        ),
      )
      setEditingAssignments(
        teacherList.reduce(
          (acc, teacher) => ({
            ...acc,
            [teacher.uid]: {
              position: teacher.position || TeacherPosition.ASSISTANT,
              program: teacher.program,
              team: teacher.team,
              headTeacherId: teacher.headTeacherId,
            },
          }),
          {} as Record<string, TeacherAssignmentDraft>,
        ),
      )
    } catch (loadError) {
      const message = errorText(loadError, '사용자 목록을 불러오지 못했습니다.')
      setError(message)
      notifyError(message)
    } finally {
      setIsLoadingTeachers(false)
    }
  }, [canRenderTeacherSettings, isUserManager])

  useEffect(() => {
    void loadTeachers()
  }, [loadTeachers])

  useEffect(() => {
    if (window.location.hash !== '#parents' || !canReviewParents) return
    document.getElementById('parents')?.scrollIntoView()
  }, [canReviewParents])

  const handleCreateTeacher = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setSuccessMessage(null)

    if (!canCreateTeacher) {
      setError('선생님 계정은 관리자나 임원만 만들 수 있습니다.')
      notifyError('선생님 계정은 관리자나 임원만 만들 수 있습니다.')
      return
    }

    if (initialPassword.trim().length < 6) {
      const message = '초기 비밀번호는 6자 이상이어야 합니다.'
      setError(message)
      notifyError(message)
      return
    }

    const normalizedName = displayName.trim().normalize('NFC')
    if (!/^[a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ._-]{2,30}$/i.test(normalizedName)) {
      const message =
        '이름(로그인 아이디)은 한글/영문/숫자/._- 조합으로 2~30자여야 합니다.'
      setError(message)
      notifyError(message)
      return
    }

    const normalizedHeadTeacherId =
      position === TeacherPosition.ASSISTANT
        ? headTeacherId || undefined
        : undefined
    const normalizedProgram =
      position === TeacherPosition.OPERATIONS_TEACHER
        ? undefined
        : program || undefined
    const normalizedTeam =
      position === TeacherPosition.OPERATIONS_TEACHER
        ? undefined
        : team || undefined

    setIsCreating(true)
    try {
      const officerPosition =
        isSiteAdmin && createOfficer !== NO_OFFICER_POSITION
          ? (createOfficer as OfficerPosition)
          : undefined
      const createdTeacher = await createTeacherAccount({
        displayName: normalizedName,
        loginId: normalizedName,
        password: initialPassword.trim(),
        position,
        program: normalizedProgram,
        team: normalizedTeam,
        headTeacherId: normalizedHeadTeacherId,
        officerPosition,
      })
      setDisplayName('')
      setInitialPassword(INITIAL_TEACHER_PASSWORD)
      setCreateOfficer(NO_OFFICER_POSITION)
      setPosition(TeacherPosition.ASSISTANT)
      setProgram(DEFAULT_TEACHER_PROGRAM)
      setTeam(DEFAULT_TEACHER_TEAM)
      setHeadTeacherId('')
      setSuccessMessage(
        `${createdTeacher.displayName} 선생님 계정을 생성했습니다. 로그인 아이디는 ${createdTeacher.loginId}이고, 초기 비밀번호는 ${initialPassword.trim()} 입니다.`,
      )
      notifySuccess('선생님 계정을 생성했습니다.')
      await loadTeachers()
    } catch (createError) {
      const message = errorText(createError, '선생님 계정을 생성하지 못했습니다.')
      setError(message)
      notifyError(message)
    } finally {
      setIsCreating(false)
    }
  }

  const handleSaveTeacherAssignment = async (teacher: User) => {
    const assignment = editingAssignments[teacher.uid]
    if (!assignment) {
      setError('수정할 선생님 정보를 찾을 수 없습니다.')
      notifyError('수정할 선생님 정보를 찾을 수 없습니다.')
      return
    }

    setError(null)
    setSuccessMessage(null)
    setIsSavingTeacherId(teacher.uid)
    try {
      await userService.updateTeacherAssignment(teacher.uid, assignment)
      setSuccessMessage(
        `${teacher.displayName} 선생님의 소속 정보를 저장했습니다.`,
      )
      notifySuccess('선생님 소속을 저장했습니다.')
      await loadTeachers()
    } catch (updateError) {
      const message = errorText(updateError, '선생님 정보를 저장하지 못했습니다.')
      setError(message)
      notifyError(message)
    } finally {
      setIsSavingTeacherId(null)
    }
  }

  const handleSaveOfficerPosition = async (teacher: User) => {
    const draft = officerDrafts[teacher.uid] || NO_OFFICER_POSITION
    const next =
      draft === NO_OFFICER_POSITION ? null : (draft as OfficerPosition)

    setError(null)
    setSuccessMessage(null)
    setSavingOfficerId(teacher.uid)
    try {
      await userService.updateOfficerPosition(teacher.uid, next)
      if (user?.uid === teacher.uid) {
        updateUser({ officerPosition: next ?? undefined })
      }
      setSuccessMessage(
        next
          ? `${teacher.displayName} 님의 임원 직책을 저장했습니다.`
          : `${teacher.displayName} 님의 임원 직책을 해제했습니다.`,
      )
      notifySuccess(next ? '임원 직책을 저장했습니다.' : '임원 직책을 해제했습니다.')
      await loadTeachers()
    } catch (updateError) {
      const message = errorText(updateError, '임원 직책을 저장하지 못했습니다.')
      setError(message)
      notifyError(message)
    } finally {
      setSavingOfficerId(null)
    }
  }

  const handleToggleAdmin = async (account: User, next: boolean) => {
    if (!user || !canAssignAdmin(user, account)) {
      notifyError('관리자 권한은 다른 선생님 계정에만 관리자가 바꿀 수 있습니다.')
      return
    }
    if (!next && isActiveAdmin(account) && activeAdminCount <= 1) {
      notifyError('마지막 활성 관리자의 권한은 해제할 수 없습니다.')
      return
    }

    setSavingFlagId(account.uid)
    setError(null)
    setSuccessMessage(null)
    try {
      await userService.updateUserAdminAccess(account.uid, next)
      notifySuccess(next ? '관리자 권한을 부여했습니다.' : '관리자 권한을 해제했습니다.')
      await loadTeachers()
    } catch (updateError) {
      const message = errorText(updateError, '관리자 권한을 바꾸지 못했습니다.')
      setError(message)
      notifyError(message)
    } finally {
      setSavingFlagId(null)
    }
  }

  const handleToggleActive = async (account: User, next: boolean) => {
    if (!user || !canChangeUserActive(user, account)) {
      notifyError(
        user?.uid === account.uid
          ? '본인의 활성 상태는 바꿀 수 없습니다.'
          : '이 계정의 활성 상태는 바꿀 수 없습니다.',
      )
      return
    }
    if (!next && isActiveAdmin(account) && activeAdminCount <= 1) {
      notifyError('마지막 활성 관리자는 비활성화할 수 없습니다.')
      return
    }

    setSavingFlagId(account.uid)
    setError(null)
    setSuccessMessage(null)
    try {
      await userService.updateUserActive(account.uid, next)
      notifySuccess(next ? '계정을 활성화했습니다.' : '계정을 비활성화했습니다.')
      await loadTeachers()
    } catch (updateError) {
      const message = errorText(updateError, '활성 상태를 바꾸지 못했습니다.')
      setError(message)
      notifyError(message)
    } finally {
      setSavingFlagId(null)
    }
  }

  const handleDeleteAccount = async () => {
    if (!accountToDelete || !user || !canDeleteUser(user, accountToDelete)) {
      notifyError('비활성 계정만 관리자가 삭제할 수 있습니다.')
      return
    }

    setIsDeletingAccount(true)
    setError(null)
    setSuccessMessage(null)
    try {
      await userService.deleteInactiveAccount(user, accountToDelete)
      notifySuccess('계정을 삭제했어요')
      setAccountToDelete(null)
      await loadTeachers()
    } catch (deleteError) {
      const message = errorText(deleteError, '계정을 삭제하지 못했습니다.')
      setError(message)
      notifyError(message)
    } finally {
      setIsDeletingAccount(false)
    }
  }

  const handleChangePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPasswordError(null)
    setPasswordSuccessMessage(null)

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPasswordError('모든 비밀번호 항목을 입력해주세요.')
      notifyError('모든 비밀번호 항목을 입력해주세요.')
      return
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordError('새 비밀번호와 확인 비밀번호가 일치하지 않습니다.')
      notifyError('새 비밀번호와 확인 비밀번호가 일치하지 않습니다.')
      return
    }

    if (newPassword.length < 6) {
      setPasswordError('새 비밀번호는 6자 이상이어야 합니다.')
      notifyError('새 비밀번호는 6자 이상이어야 합니다.')
      return
    }

    setIsChangingPassword(true)
    try {
      await updateCurrentUserPassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setPasswordSuccessMessage('비밀번호가 변경되었습니다.')
      notifySuccess('비밀번호를 변경했습니다.')
    } catch (passwordUpdateError) {
      const message = errorText(passwordUpdateError, '비밀번호를 변경하지 못했습니다.')
      setPasswordError(message)
      notifyError(message)
    } finally {
      setIsChangingPassword(false)
    }
  }

  return (
    <div className="space-y-6">
      {canReviewParents ? <ParentLinksSection /> : null}

      <Card>
        <CardHeader>
          <CardTitle>테마 설정</CardTitle>
          <CardDescription>
            라이트 모드와 다크 모드를 바꿀 수 있습니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeSelector />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>내 비밀번호 변경</CardTitle>
          <CardDescription>
            로그인 후 언제든지 본인 비밀번호를 변경할 수 있습니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {(passwordError || passwordSuccessMessage) && (
            <Alert variant={passwordError ? 'destructive' : 'default'}>
              <AlertDescription>
                {passwordError || passwordSuccessMessage}
              </AlertDescription>
            </Alert>
          )}
          <form
            className="grid gap-4 md:grid-cols-2 mt-4"
            onSubmit={handleChangePassword}
          >
            <Input
              type="password"
              placeholder="현재 비밀번호"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              disabled={isChangingPassword}
              required
            />
            <div />
            <Input
              type="password"
              placeholder="새 비밀번호 (6자 이상)"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              disabled={isChangingPassword}
              required
            />
            <Input
              type="password"
              placeholder="새 비밀번호 확인"
              value={confirmNewPassword}
              onChange={(event) => setConfirmNewPassword(event.target.value)}
              disabled={isChangingPassword}
              required
            />
            <div className="md:col-span-2">
              <Button
                type="submit"
                variant="secondary"
                disabled={isChangingPassword}
              >
                {isChangingPassword ? '변경 중...' : '내 비밀번호 변경'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {canRenderTeacherSettings && (
        <>
          {(error || successMessage) && (
            <Alert variant={error ? 'destructive' : 'default'}>
              <AlertDescription>{error || successMessage}</AlertDescription>
            </Alert>
          )}

          {canCreateTeacher ? (
          <Card>
            <CardHeader>
              <CardTitle>선생님 추가</CardTitle>
              <CardDescription>
                이름과 초기 비밀번호로 선생님 계정을 만듭니다. 임원 직책은
                관리자만 지정합니다.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                className="grid gap-4 md:grid-cols-2"
                onSubmit={handleCreateTeacher}
              >
                <div className="space-y-2">
                  <label className="text-sm font-medium">선생님 이름</label>
                  <Input
                    placeholder="선생님 이름 (동명이인은 A/B/C 포함)"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    required
                    disabled={isCreating}
                  />
                </div>
                <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                  로그인 아이디: {previewLoginId || '이름 입력 후 자동 생성'}
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">초기 비밀번호</label>
                  <Input
                    type="text"
                    value={initialPassword}
                    onChange={(event) => setInitialPassword(event.target.value)}
                    disabled={isCreating}
                    required
                    minLength={6}
                  />
                </div>
                {isSiteAdmin ? (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">임원 직책</label>
                    <Select value={createOfficer} onValueChange={setCreateOfficer}>
                      <SelectTrigger aria-label="추가할 임원 직책">
                        <SelectValue placeholder="임원 직책" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_OFFICER_POSITION}>없음</SelectItem>
                        {OFFICER_POSITIONS.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
                <Select
                  value={position}
                  onValueChange={(value) => {
                    const nextPosition = value as TeacherPosition
                    setPosition(nextPosition)
                    if (nextPosition !== TeacherPosition.ASSISTANT) {
                      setHeadTeacherId('')
                    }
                    if (nextPosition === TeacherPosition.OPERATIONS_TEACHER) {
                      setProgram('')
                      setTeam('')
                    } else if (!program || !team) {
                      setProgram(DEFAULT_TEACHER_PROGRAM)
                      setTeam(DEFAULT_TEACHER_TEAM)
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="직책 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {TEACHER_POSITIONS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={headTeacherId || 'none'}
                  onValueChange={(value) =>
                    setHeadTeacherId(value === 'none' ? '' : value)
                  }
                  disabled={position !== TeacherPosition.ASSISTANT}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="소속 담임 선택 (보조 선생님만)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">미지정</SelectItem>
                    {headTeacherOptions.map((item) => (
                      <SelectItem key={item.uid} value={item.uid}>
                        {item.displayName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={program || 'none'}
                  onValueChange={(value) =>
                    setProgram(
                      value === 'none' ? '' : (value as TeacherProgram),
                    )
                  }
                  disabled={position === TeacherPosition.OPERATIONS_TEACHER}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="소속 클럽 선택 (운영 선생님은 없음)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">클럽 없음</SelectItem>
                    {TEACHER_PROGRAM_OPTIONS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={team || 'none'}
                  onValueChange={(value) =>
                    setTeam(value === 'none' ? '' : (value as TeacherTeam))
                  }
                  disabled={position === TeacherPosition.OPERATIONS_TEACHER}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="소속 팀 선택 (운영 선생님은 없음)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">팀 없음</SelectItem>
                    {TEACHER_TEAM_OPTIONS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="md:col-span-2">
                  <Button type="submit" disabled={isCreating}>
                    {isCreating ? '생성 중...' : '선생님 추가'}
                  </Button>
                </div>
                <div className="md:col-span-2 rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
                  생성 후 안내: 1) 이름(로그인 아이디)과 초기 비밀번호 전달 2)
                  첫 로그인 후 설정에서 비밀번호 변경 안내
                </div>
              </form>
            </CardContent>
          </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>계정 변경 안내</CardTitle>
              <CardDescription>
                Spark 플랜에서는 서버 함수 없이 타인 비밀번호를 직접 변경할 수
                없습니다.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
                <li>
                  아이디/비밀번호 변경이 필요하면 새 계정을 생성해서
                  안내해주세요.
                </li>
                <li>
                  Blaze 플랜 전환 후 Cloud Functions를 사용하면 관리자 수정
                  기능을 안전하게 추가할 수 있습니다.
                </li>
              </ul>
            </CardContent>
          </Card>

          {isUserManager ? (
          <Card>
            <CardHeader>
              <CardTitle>사용자</CardTitle>
              <CardDescription>
                선생님과 학부모 계정입니다. 비활성 계정은 목록에 남고, 배정
                목록에서는 빠집니다.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {ACCOUNT_FILTERS.map((filter) => (
                  <Button
                    key={filter.value}
                    type="button"
                    size="sm"
                    variant={accountFilter === filter.value ? 'default' : 'outline'}
                    onClick={() => setAccountFilter(filter.value)}
                  >
                    {filter.label}
                  </Button>
                ))}
              </div>
              {isLoadingTeachers ? (
                <p className="text-sm text-muted-foreground">불러오는 중...</p>
              ) : visibleAccounts.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  표시할 계정이 없습니다.
                </p>
              ) : (
                <div className="space-y-2">
                  {visibleAccounts.map((teacher) => {
                    const parentAccount = isParent(teacher)
                    const inactive = !isAccountActive(teacher)
                    const flagBusy = savingFlagId === teacher.uid
                    const detailsExpanded =
                      !parentAccount && Boolean(expandedTeacherIds[teacher.uid])
                    const detailsId = `teacher-details-${teacher.uid}`
                    const assignmentChanged =
                      !parentAccount &&
                      isAssignmentChanged(
                        teacher,
                        editingAssignments[teacher.uid],
                      )
                    const officerChanged =
                      !parentAccount &&
                      isSiteAdmin &&
                      (officerDrafts[teacher.uid] || NO_OFFICER_POSITION) !==
                        (teacher.officerPosition || NO_OFFICER_POSITION)
                    const hasUnsavedChanges = assignmentChanged || officerChanged
                    return (
                    <div
                      key={teacher.uid}
                      className="rounded-md border p-3 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className={`min-w-0 ${inactive ? 'opacity-60' : ''}`}>
                          <p className="font-medium">
                            {teacher.displayName}{' '}
                            {inactive ? (
                              <span className="ml-1 rounded border px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                                비활성
                              </span>
                            ) : null}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            로그인 아이디: {teacher.loginId || teacher.email}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {parentAccount ? (
                              <>학부모{teacher.phoneNumber ? ` / ${teacher.phoneNumber}` : ''}</>
                            ) : (
                              <>
                                현재:{' '}
                                {teacher.position
                                  ? getPositionLabel(teacher.position)
                                  : '직책 미지정'}{' '}
                                / {getTeacherProgramLabel(teacher.program)} /{' '}
                                {getTeacherTeamLabel(teacher.team)}
                                {teacher.position === TeacherPosition.ASSISTANT &&
                                teacher.headTeacherId
                                  ? ` / 소속 담임: ${teachers.find((t) => t.uid === teacher.headTeacherId)?.displayName || '알 수 없음'}`
                                  : ''}
                                {' / 임원: '}
                                {getOfficerPositionLabel(teacher.officerPosition) ||
                                  '없음'}
                                {isAdmin(teacher) ? ' / 관리자' : ''}
                              </>
                            )}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          {accountFilter === 'inactive' &&
                          user &&
                          canDeleteUser(user, teacher) ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={isDeletingAccount}
                              onClick={() => setAccountToDelete(teacher)}
                            >
                              삭제
                            </Button>
                          ) : null}
                          {parentAccount ? null : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              aria-expanded={detailsExpanded}
                              aria-controls={detailsId}
                              onClick={() =>
                                setExpandedTeacherIds((prev) => ({
                                  ...prev,
                                  [teacher.uid]: !prev[teacher.uid],
                                }))
                              }
                            >
                              {detailsExpanded ? '접기' : '상세 수정'}
                              {detailsExpanded ? (
                                <ChevronUp className="ml-1 h-4 w-4" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="ml-1 h-4 w-4" aria-hidden="true" />
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                      {hasUnsavedChanges && !detailsExpanded ? (
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                          저장하지 않은 변경이 있습니다. ‘상세 수정’을 눌러 확인해 주세요.
                        </p>
                      ) : null}
                      {parentAccount ? null : (
                        <ProfilePhotoEditor
                          kind="user"
                          id={teacher.uid}
                          name={teacher.displayName}
                        />
                      )}
                      {parentAccount ? null : (
                      <div
                        id={detailsId}
                        hidden={!detailsExpanded}
                        className="space-y-3 border-t pt-3"
                      >
                      <div className="grid gap-2 md:grid-cols-3">
                        <Select
                          value={
                            editingAssignments[teacher.uid]?.position ||
                            TeacherPosition.ASSISTANT
                          }
                          onValueChange={(value) =>
                            setEditingAssignments((prev) => ({
                              ...prev,
                              [teacher.uid]: {
                                position: value as TeacherPosition,
                                program:
                                  (value as TeacherPosition) ===
                                  TeacherPosition.OPERATIONS_TEACHER
                                    ? undefined
                                    : prev[teacher.uid]?.program ||
                                      teacher.program ||
                                      DEFAULT_TEACHER_PROGRAM,
                                team:
                                  (value as TeacherPosition) ===
                                  TeacherPosition.OPERATIONS_TEACHER
                                    ? undefined
                                    : prev[teacher.uid]?.team ||
                                      teacher.team ||
                                      DEFAULT_TEACHER_TEAM,
                                headTeacherId:
                                  (value as TeacherPosition) ===
                                  TeacherPosition.ASSISTANT
                                    ? prev[teacher.uid]?.headTeacherId ||
                                      teacher.headTeacherId
                                    : undefined,
                              },
                            }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="직책 선택" />
                          </SelectTrigger>
                          <SelectContent>
                            {TEACHER_POSITIONS.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Select
                          value={
                            editingAssignments[teacher.uid]?.headTeacherId ||
                            'none'
                          }
                          onValueChange={(value) =>
                            setEditingAssignments((prev) => ({
                              ...prev,
                              [teacher.uid]: {
                                position:
                                  prev[teacher.uid]?.position ||
                                  teacher.position ||
                                  TeacherPosition.ASSISTANT,
                                program:
                                  prev[teacher.uid]?.program ||
                                  teacher.program ||
                                  DEFAULT_TEACHER_PROGRAM,
                                team:
                                  prev[teacher.uid]?.team ||
                                  teacher.team ||
                                  DEFAULT_TEACHER_TEAM,
                                headTeacherId:
                                  value === 'none' ? undefined : value,
                              },
                            }))
                          }
                          disabled={
                            (editingAssignments[teacher.uid]?.position ||
                              teacher.position ||
                              TeacherPosition.ASSISTANT) !==
                            TeacherPosition.ASSISTANT
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="소속 담임" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">미지정</SelectItem>
                            {headTeacherOptions
                              .filter((item) => item.uid !== teacher.uid)
                              .map((item) => (
                                <SelectItem key={item.uid} value={item.uid}>
                                  {item.displayName}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                        <Select
                          value={
                            editingAssignments[teacher.uid]?.program || 'none'
                          }
                          onValueChange={(value) =>
                            setEditingAssignments((prev) => ({
                              ...prev,
                              [teacher.uid]: {
                                position:
                                  prev[teacher.uid]?.position ||
                                  teacher.position ||
                                  TeacherPosition.ASSISTANT,
                                program:
                                  value === 'none'
                                    ? undefined
                                    : (value as TeacherProgram),
                                team: prev[teacher.uid]?.team || teacher.team,
                                headTeacherId:
                                  prev[teacher.uid]?.headTeacherId ||
                                  teacher.headTeacherId,
                              },
                            }))
                          }
                          disabled={
                            (editingAssignments[teacher.uid]?.position ||
                              teacher.position ||
                              TeacherPosition.ASSISTANT) ===
                            TeacherPosition.OPERATIONS_TEACHER
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="클럽 선택 (운영 선생님은 없음)" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">클럽 없음</SelectItem>
                            {TEACHER_PROGRAM_OPTIONS.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Select
                          value={
                            editingAssignments[teacher.uid]?.team || 'none'
                          }
                          onValueChange={(value) =>
                            setEditingAssignments((prev) => ({
                              ...prev,
                              [teacher.uid]: {
                                position:
                                  prev[teacher.uid]?.position ||
                                  teacher.position ||
                                  TeacherPosition.ASSISTANT,
                                program:
                                  prev[teacher.uid]?.program ||
                                  teacher.program ||
                                  DEFAULT_TEACHER_PROGRAM,
                                team:
                                  value === 'none'
                                    ? undefined
                                    : (value as TeacherTeam),
                                headTeacherId:
                                  prev[teacher.uid]?.headTeacherId ||
                                  teacher.headTeacherId,
                              },
                            }))
                          }
                          disabled={
                            (editingAssignments[teacher.uid]?.position ||
                              teacher.position ||
                              TeacherPosition.ASSISTANT) ===
                            TeacherPosition.OPERATIONS_TEACHER
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="팀 선택 (운영 선생님은 없음)" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">팀 없음</SelectItem>
                            {TEACHER_TEAM_OPTIONS.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {parentAccount ? null : (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                          {assignmentChanged ? (
                            <p className="text-xs font-medium text-amber-700 dark:text-amber-400 sm:mr-auto">
                              소속이 바뀌었습니다. ‘정보 저장’을 눌러 주세요.
                            </p>
                          ) : null}
                          <Button
                            type="button"
                            size="sm"
                            className="w-full sm:w-auto"
                            disabled={isSavingTeacherId === teacher.uid}
                            onClick={() => handleSaveTeacherAssignment(teacher)}
                          >
                            {isSavingTeacherId === teacher.uid
                              ? '저장 중...'
                              : '정보 저장'}
                          </Button>
                        </div>
                      )}
                      <div className="grid gap-2 sm:grid-cols-2">
                        {isSiteAdmin && !parentAccount ? (
                          <FlagToggle
                            label="관리자 권한"
                            checked={isAdmin(teacher)}
                            disabled={
                              flagBusy || !user || !canAssignAdmin(user, teacher)
                            }
                            onChange={(next) => void handleToggleAdmin(teacher, next)}
                          />
                        ) : null}
                        <FlagToggle
                          label="활성"
                          checked={!inactive}
                          disabled={
                            flagBusy || !user || !canChangeUserActive(user, teacher)
                          }
                          onChange={(next) => void handleToggleActive(teacher, next)}
                        />
                      </div>
                      {isSiteAdmin && !parentAccount ? (
                        <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-end">
                          <div className="min-w-0 flex-1 space-y-1">
                            <label className="text-sm font-medium">
                              임원 직책
                            </label>
                            <Select
                              value={
                                officerDrafts[teacher.uid] ||
                                NO_OFFICER_POSITION
                              }
                              onValueChange={(value) =>
                                setOfficerDrafts((prev) => ({
                                  ...prev,
                                  [teacher.uid]: value,
                                }))
                              }
                            >
                              <SelectTrigger aria-label="임원 직책">
                                <SelectValue placeholder="임원 직책" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value={NO_OFFICER_POSITION}>
                                  없음
                                </SelectItem>
                                {OFFICER_POSITIONS.map((item) => (
                                  <SelectItem
                                    key={item.value}
                                    value={item.value}
                                  >
                                    {item.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={savingOfficerId === teacher.uid}
                            onClick={() => handleSaveOfficerPosition(teacher)}
                          >
                            {savingOfficerId === teacher.uid
                              ? '저장 중...'
                              : '임원 직책 저장'}
                          </Button>
                        </div>
                      ) : null}
                      </div>
                      )}
                      {parentAccount ? (
                        <div className="grid gap-2 sm:grid-cols-2">
                          <FlagToggle
                            label="활성"
                            checked={!inactive}
                            disabled={
                              flagBusy || !user || !canChangeUserActive(user, teacher)
                            }
                            onChange={(next) => void handleToggleActive(teacher, next)}
                          />
                        </div>
                      ) : null}
                    </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
          ) : null}

          <Dialog
            open={accountToDelete !== null}
            onOpenChange={(open) => {
              if (!open && !isDeletingAccount) setAccountToDelete(null)
            }}
          >
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {accountToDelete?.displayName || '이'} 계정을 삭제할까요?
                </DialogTitle>
                <DialogDescription>
                  삭제하면 되돌릴 수 없어요.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  {accountToDelete && isParent(accountToDelete)
                    ? '학부모 연결 기록은 함께 지워집니다. 게시글이 있으면 작성자 이름과 함께 남습니다.'
                    : '담당·임시 담당으로 연결된 학생은 미배정이 됩니다. 게시글은 작성자 이름과 함께 남습니다.'}
                </p>
                <p>
                  같은 아이디나 전화번호는 관리자가 로그인 계정을 정리하기 전까지
                  다시 쓸 수 없어요.
                </p>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isDeletingAccount}
                  onClick={() => setAccountToDelete(null)}
                >
                  취소
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isDeletingAccount}
                  onClick={() => void handleDeleteAccount()}
                >
                  {isDeletingAccount ? '삭제 중...' : '삭제'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}

    </div>
  )
}
