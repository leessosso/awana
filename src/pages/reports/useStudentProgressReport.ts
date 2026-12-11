import { useEffect } from "react";

import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useStudentStore } from '../../store/studentStore'
import { useSparksHandbookStore } from '../../store/sparksHandbookStore'
import { useAttendanceStore } from '../../store/attendanceStore'
import { AttendanceStatus } from '../../models'
import { Club } from '../../constants'
import { SparksHandbook, JewelType } from '../../models/SparksHandbookProgress'
import type { JewelSection } from '../../models/SparksHandbookProgress'
export function useStudentProgressReport() {
  const navigate = useNavigate()
  const { studentId } = useParams<{ studentId: string }>()
  const { students } = useStudentStore()
  const { studentProgresses } = useSparksHandbookStore()
  const { attendanceRecords } = useAttendanceStore()

  const [loading] = useState(false)
  const [selectedStudentId, setSelectedStudentId] = useState(studentId || '')

  const student = students?.find((s) => s.id === selectedStudentId)
  const progress = selectedStudentId
    ? studentProgresses.get(selectedStudentId) || []
    : []
  const studentAttendance = attendanceRecords.filter(
    (a) => a.studentId === selectedStudentId,
  )
  const reportStudents = useMemo(
    () =>
      students?.filter(
        (s) => s.club === Club.SPARKS || s.club === Club.TNT,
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

  // 특정 섹션의 완료 날짜 가져오기
  const getSectionDate = (
    handbook: SparksHandbook,
    jewelType: JewelType,
    section: JewelSection,
  ): string => {
    const progressItem = progress.find(
      (item) =>
        item.kind === 'jewel' &&
        item.handbook === handbook &&
        item.jewelType === jewelType &&
        item.section?.major === section.major &&
        item.section?.minor === section.minor,
    )

    if (progressItem) {
      const date = progressItem.completedDate
      return `${date.getMonth() + 1}/${date.getDate()}`
    }
    return ''
  }

  // 월별 출석 통계 계산
  const getMonthlyAttendance = (month: number) => {
    const monthAttendance = studentAttendance.filter(
      (a) => a.date.getMonth() + 1 === month,
    )
    const presentCount = monthAttendance.filter(
      (a) => a.status === AttendanceStatus.PRESENT,
    ).length
    return presentCount > 0 ? presentCount.toString() : ''
  }

  const handlePrint = () => {
    window.print()
  }

  const handleStudentChange = (newStudentId: string) => {
    setSelectedStudentId(newStudentId)
    navigate(`/reports/student-progress/${newStudentId}`, { replace: true })
  }

  return {
    loading,
    student,
    reportStudents,
    selectedStudentId,
    getSectionDate,
    getMonthlyAttendance,
    handlePrint,
    handleStudentChange,
  }
}
