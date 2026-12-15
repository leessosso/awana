import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { useAuthStore } from '../../store/authStore'
import { canReviewParentLinks } from '../../utils/permissions'
import { getStudents } from '../../services/studentService'
import {
  approveParentLink,
  listPendingParentLinks,
  rejectParentLink,
  suggestStudentMatches,
} from '../../services/parentLinkService'
import type { ParentLink } from '../../models/ParentLink'
import type { Student } from '../../models/Student'
import {
  formatParentPhone,
  parentGuardianLabel,
} from '../../utils/parentIdentity'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { StudentNameCombobox } from '../reports/StudentNameCombobox'
import { formatDateShort } from '../../utils/date'

export function ParentLinksSection() {
  const user = useAuthStore((state) => state.user)
  const allowed = canReviewParentLinks(user)
  const [links, setLinks] = useState<ParentLink[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [selectedByLink, setSelectedByLink] = useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    if (!allowed) {
      setIsLoading(false)
      return
    }
    let cancelled = false
    async function load() {
      setIsLoading(true)
      try {
        const [pending, studentList] = await Promise.all([
          listPendingParentLinks(),
          getStudents(),
        ])
        if (cancelled) return
        setLinks(pending)
        setStudents(studentList)
        setSelectedByLink((current) => {
          const next = { ...current }
          pending.forEach((link) => {
            if (next[link.id]) return
            const stored = studentList.filter((student) =>
              link.suggestedStudentIds.includes(student.id),
            )
            const matches =
              stored.length > 0
                ? stored
                : suggestStudentMatches(studentList, link.requestedChildName)
            if (matches.length === 1) next[link.id] = matches[0].id
          })
          return next
        })
      } catch (error) {
        if (!cancelled) {
          notifyError(errorText(error, '승인 대기 목록을 불러오지 못했습니다.'))
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [allowed])

  const handleApprove = async (link: ParentLink) => {
    if (!user) return
    const studentId = selectedByLink[link.id]
    const student = students.find((item) => item.id === studentId)
    if (!student) {
      notifyError('연결할 학생을 선택해주세요.')
      return
    }
    setBusyId(link.id)
    try {
      await approveParentLink({
        linkId: link.id,
        studentId: student.id,
        studentName: student.name,
        reviewerUid: user.uid,
      })
      setLinks((current) => current.filter((item) => item.id !== link.id))
      notifySuccess(`${student.name} 학생과 연결했습니다.`)
    } catch (error) {
      notifyError(errorText(error, '연결을 승인하지 못했습니다.'))
    } finally {
      setBusyId(null)
    }
  }

  const handleReject = async (link: ParentLink) => {
    if (!user) return
    setBusyId(link.id)
    try {
      await rejectParentLink(link.id, user.uid)
      setLinks((current) => current.filter((item) => item.id !== link.id))
      notifySuccess('연결 요청을 거절했습니다.')
    } catch (error) {
      notifyError(errorText(error, '연결 요청을 거절하지 못했습니다.'))
    } finally {
      setBusyId(null)
    }
  }

  if (!allowed) {
    return (
      <p className="py-6 text-sm text-muted-foreground">
        학부모 승인은 선생님만 할 수 있습니다.
      </p>
    )
  }

  return (
    <section id="parents" className="scroll-mt-20 space-y-4">
      <div>
        <h2 className="text-2xl font-bold">학부모 승인</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          가입할 때 입력한 자녀 이름을 학생 명단과 맞춘 뒤 연결합니다.
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">불러오는 중...</p>
      ) : null}

      {!isLoading && links.length === 0 ? (
        <Card>
          <CardContent className="p-4 text-sm text-muted-foreground sm:p-6">
            대기 중인 학부모 가입이 없습니다.
          </CardContent>
        </Card>
      ) : null}

      {links.map((link) => {
        const suggestions = suggestStudentMatches(
          students,
          link.requestedChildName,
        ).slice(0, 5)
        const busy = busyId === link.id
        return (
          <Card key={link.id}>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-lg">
                {link.parentName} {parentGuardianLabel(link.parentGuardian)}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {formatParentPhone(link.phoneNumber)} · 입력한 자녀 이름{' '}
                {link.requestedChildName} · {formatDateShort(link.createdAt)}
              </p>
            </CardHeader>
            <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
              {suggestions.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium">이름과 가까운 학생</p>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((student) => (
                      <button
                        key={student.id}
                        type="button"
                        className="h-10 rounded-md border px-3 text-sm"
                        onClick={() =>
                          setSelectedByLink((current) => ({
                            ...current,
                            [link.id]: student.id,
                          }))
                        }
                      >
                        {student.name}
                        {student.club ? ` · ${student.club}` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  같은 이름의 학생이 없습니다. 아래에서 학생을 직접 고르세요.
                </p>
              )}

              <StudentNameCombobox
                students={students.map((student) => ({
                  id: student.id,
                  name: student.name,
                  club: student.club,
                }))}
                selectedStudentId={selectedByLink[link.id] || ''}
                onStudentChange={(studentId) =>
                  setSelectedByLink((current) => ({
                    ...current,
                    [link.id]: studentId,
                  }))
                }
              />

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  disabled={busy || !selectedByLink[link.id]}
                  onClick={() => void handleApprove(link)}
                >
                  승인
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void handleReject(link)}
                >
                  거절
                </Button>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </section>
  )
}
