import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useStudentStore } from '../../store/studentStore'
import { Club } from '../../constants'

export function useStudentProgressReport() {
  const navigate = useNavigate()
  const { studentId } = useParams<{ studentId: string }>()
  const { students } = useStudentStore()

  const [selectedStudentId, setSelectedStudentId] = useState(studentId || '')

  useEffect(() => {
    if (studentId && studentId !== selectedStudentId) {
      setSelectedStudentId(studentId)
    }
  }, [studentId, selectedStudentId])

  const student = students?.find((item) => item.id === selectedStudentId)
  const reportStudents = useMemo(
    () =>
      students?.filter(
        (item) => item.club === Club.SPARKS || item.club === Club.TNT,
      ) || [],
    [students],
  )

  useEffect(() => {
    if (!selectedStudentId && reportStudents.length > 0) {
      const firstStudent = reportStudents[0]
      setSelectedStudentId(firstStudent.id)
      navigate(`/reports/student-progress/${firstStudent.id}`, {
        replace: true,
      })
    }
  }, [selectedStudentId, reportStudents, navigate])

  const handleStudentChange = (newStudentId: string) => {
    setSelectedStudentId(newStudentId)
    navigate(`/reports/student-progress/${newStudentId}`, { replace: true })
  }

  return {
    student,
    reportStudents,
    selectedStudentId,
    handleStudentChange,
  }
}
