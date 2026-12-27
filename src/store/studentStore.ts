import { create } from 'zustand'
import type { Student, StudentFormData } from '../models/Student'
import * as studentService from '../services/studentService'
import { useAuthStore } from './authStore'
import {
  canManageChurchData,
  canManageStudents,
  canViewAllStudents,
  getScopedTeacherId,
} from '../utils/permissions'

interface StudentState {
  students: Student[]
  isLoading: boolean
  error: string | null
  fetchStudents: () => Promise<void>
  createStudent: (studentData: StudentFormData) => Promise<void>
  bulkCreateStudents: (
    inputs: studentService.BulkStudentInput[],
    onProgress?: (done: number, total: number) => void,
  ) => Promise<studentService.BulkStudentRowResult[]>
  updateStudent: (
    studentId: string,
    studentData: Partial<StudentFormData>,
  ) => Promise<void>
  setAchievementMark: (
    studentId: string,
    key: string,
    value: string | null,
  ) => Promise<void>
  deleteStudent: (studentId: string) => Promise<void>
  getStudent: (studentId: string) => Promise<Student | null>
  clearError: () => void
}

export const useStudentStore = create<StudentState>((set, get) => ({
  students: [],
  isLoading: false,
  error: null,

  fetchStudents: async () => {
    const { user } = useAuthStore.getState()
    if (!user) {
      set({ error: '로그인이 필요합니다.' })
      return
    }

    set({ isLoading: true, error: null })
    try {
      // 교회 전체 관리 권한이 있는 경우 모든 학생 조회, 그렇지 않으면 자신이 담당하는 학생만 조회
      const teacherId = canViewAllStudents(user)
        ? undefined
        : getScopedTeacherId(user)
      const students = await studentService.getStudents(teacherId)
      set({ students, isLoading: false })
    } catch (error) {
      set({
        error:
          error instanceof Error
            ? error.message
            : '학생 목록을 불러오는데 실패했습니다.',
        isLoading: false,
      })
    }
  },

  createStudent: async (studentData: StudentFormData) => {
    const { user } = useAuthStore.getState()
    if (!user?.uid) {
      throw new Error('인증 정보가 없습니다.')
    }
    if (!canManageStudents(user)) {
      throw new Error('학생을 추가할 권한이 없습니다.')
    }

    set({ isLoading: true, error: null })
    try {
      // 담당 선생님이 지정되지 않았고, 교회 전체 관리 권한이 없으면 현재 사용자를 담당 선생님으로 설정
      const finalData = {
        ...studentData,
        assignedTeacherId:
          studentData.assignedTeacherId ||
          (canManageChurchData(user) ? undefined : getScopedTeacherId(user)),
      }
      await studentService.createStudent(finalData, user.uid)
      await get().fetchStudents()
      set({ isLoading: false })
    } catch (error) {
      set({
        error:
          error instanceof Error ? error.message : '학생 등록에 실패했습니다.',
        isLoading: false,
      })
      throw error
    }
  },

  bulkCreateStudents: async (inputs, onProgress) => {
    const { user } = useAuthStore.getState()
    if (!user?.uid) {
      throw new Error('인증 정보가 없습니다.')
    }
    if (!canManageStudents(user)) {
      throw new Error('학생을 추가할 권한이 없습니다.')
    }
    const results = await studentService.bulkCreateStudents(
      inputs,
      user.uid,
      onProgress,
    )
    if (results.some((result) => result.ok)) {
      await get().fetchStudents()
    }
    return results
  },

  setAchievementMark: async (studentId, key, value) => {
    await studentService.setAchievementMark(studentId, key, value)
    set((state) => ({
      students: state.students.map((student) => {
        if (student.id !== studentId) return student
        const marks = { ...(student.achievementMarks || {}) }
        if (!value) delete marks[key]
        else marks[key] = value
        return { ...student, achievementMarks: marks }
      }),
    }))
  },

  updateStudent: async (
    studentId: string,
    studentData: Partial<StudentFormData>,
  ) => {
    const { user } = useAuthStore.getState()
    if (!canManageStudents(user)) {
      throw new Error('학생 정보를 수정할 권한이 없습니다.')
    }
    set({ isLoading: true, error: null })
    try {
      await studentService.updateStudent(studentId, studentData, user?.uid)
      await get().fetchStudents()
      set({ isLoading: false })
    } catch (error) {
      set({
        error:
          error instanceof Error
            ? error.message
            : '학생 정보 수정에 실패했습니다.',
        isLoading: false,
      })
      throw error
    }
  },

  deleteStudent: async (studentId: string) => {
    const { user } = useAuthStore.getState()
    if (!canManageStudents(user)) {
      throw new Error('학생을 삭제할 권한이 없습니다.')
    }
    set({ isLoading: true, error: null })
    try {
      await studentService.deleteStudent(studentId)
      await get().fetchStudents()
      set({ isLoading: false })
    } catch (error) {
      set({
        error:
          error instanceof Error ? error.message : '학생 삭제에 실패했습니다.',
        isLoading: false,
      })
      throw error
    }
  },

  getStudent: async (studentId: string) => {
    set({ isLoading: true, error: null })
    try {
      const student = await studentService.getStudent(studentId)
      set({ isLoading: false })
      return student
    } catch (error) {
      set({
        error:
          error instanceof Error
            ? error.message
            : '학생 정보를 불러오는데 실패했습니다.',
        isLoading: false,
      })
      return null
    }
  },

  clearError: () => set({ error: null }),
}))
