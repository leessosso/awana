import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { StudentFormDialog } from '../../components/forms'
import { useAuthStore } from '../../store/authStore'
import { useStudentStore } from '../../store/studentStore'
import type { Student, StudentFormData } from '../../models/Student'
import type { StudentPrivateProfile, VisitRecord } from '../../models/VisitRecord'
import type { User } from '../../models/User'
import { getTeachers } from '../../services/userService'
import { getStudent } from '../../services/studentService'
import { getPrivateProfile, listVisitRecords } from '../../services/studentPrivateService'
import { errorText, notifyError } from '../../lib/notify'
import { StudentInfoView } from './StudentInfoView'

export default function StudentDetailPage() {
  const { studentId = '' } = useParams()
  const user = useAuthStore((state) => state.user)
  const [student, setStudent] = useState<Student | null>(null)
  const [profile, setProfile] = useState<StudentPrivateProfile | null>(null)
  const [records, setRecords] = useState<VisitRecord[]>([])
  const [teachers, setTeachers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [editOpen, setEditOpen] = useState(false)

  useEffect(() => {
    if (!studentId) return
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setLoadError('')
      try {
        const [nextStudent, nextProfile, nextRecords, nextTeachers] = await Promise.all([
          getStudent(studentId),
          getPrivateProfile(studentId).catch(() => null),
          listVisitRecords(studentId).catch(() => [] as VisitRecord[]),
          getTeachers().catch(() => [] as User[]),
        ])
        if (cancelled) return
        if (!nextStudent) {
          setLoadError('학생을 찾지 못했습니다.')
          setStudent(null)
        } else {
          setStudent(nextStudent)
          setProfile(nextProfile)
          setRecords(nextRecords)
          setTeachers(nextTeachers)
        }
      } catch (error) {
        if (!cancelled) {
          const message = errorText(error, '학생 정보를 불러오지 못했습니다.')
          setLoadError(message)
          notifyError(message)
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [studentId])

  const handleUpdate = async (formData: StudentFormData) => {
    if (!student) return
    await useStudentStore.getState().updateStudent(student.id, formData)
    const [nextStudent, nextProfile] = await Promise.all([
      getStudent(student.id),
      getPrivateProfile(student.id).catch(() => null),
    ])
    if (nextStudent) setStudent(nextStudent)
    setProfile(nextProfile)
    setEditOpen(false)
  }

  if (isLoading) {
    return <p className="py-4 text-sm text-muted-foreground">불러오는 중...</p>
  }

  if (loadError || !student) {
    return (
      <p className="py-4 text-sm text-muted-foreground">
        {loadError || '학생을 찾지 못했습니다.'}
      </p>
    )
  }

  const studentForForm: Student = {
    ...student,
    address: profile?.address ?? student.address,
    specialNote: profile?.specialNote ?? student.specialNote,
  }

  return (
    <>
      <StudentInfoView
        student={student}
        profile={profile}
        records={records}
        teachers={teachers}
        user={user}
        onRecordsChange={setRecords}
        onEdit={() => setEditOpen(true)}
      />
      <StudentFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        onSubmit={handleUpdate}
        student={studentForForm}
      />
    </>
  )
}
