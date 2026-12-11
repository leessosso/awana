import { create } from 'zustand'
import type {
  JewelSectionProgress,
  JewelSectionProgressFormData,
  SparksNextStep,
  SparksProgressWrite,
  StudentHandbookSummary,
} from '../models/SparksHandbookProgress'
import * as sparksHandbookService from '../services/sparksHandbookService'
import { useAuthStore } from './authStore'

interface SparksHandbookState {
  // 학생별 진도 요약 목록
  studentSummaries: Map<string, StudentHandbookSummary>
  // 학생별 상세 진도 목록
  studentProgresses: Map<string, JewelSectionProgress[]>
  isLoading: boolean
  error: string | null

  // 학생 진도 요약 조회
  fetchStudentSummary: (studentId: string) => Promise<void>
  // 모든 학생 진도 요약 조회
  fetchAllStudentSummaries: () => Promise<void>
  // 학생 상세 진도 조회
  fetchStudentProgress: (studentId: string) => Promise<void>
  // 보석 섹션 통과 기록 생성
  createJewelSectionProgress: (
    progressData: JewelSectionProgressFormData,
  ) => Promise<void>
  createSparksProgress: (progressData: SparksProgressWrite) => Promise<void>
  updateSparksProgressDate: (
    progressId: string,
    studentId: string,
    completedDate: Date,
  ) => Promise<void>
  updateJewelSectionProgress: () => Promise<void>
  deleteJewelSectionProgress: (progressId: string, studentId: string) => Promise<void>
  getNextSectionToComplete: (studentId: string) => Promise<SparksNextStep | null>
  clearError: () => void
}

export const useSparksHandbookStore = create<SparksHandbookState>(
  (set, get) => ({
    studentSummaries: new Map(),
    studentProgresses: new Map(),
    isLoading: false,
    error: null,

    fetchStudentSummary: async (studentId: string) => {
      set({ isLoading: true, error: null })
      try {
        const summary =
          await sparksHandbookService.getStudentHandbookSummary(studentId)
        const summaries = new Map(get().studentSummaries)
        summaries.set(studentId, summary)
        set({ studentSummaries: summaries, isLoading: false })
      } catch (error) {
        set({
          error:
            error instanceof Error
              ? error.message
              : '학생 진도 요약을 불러오는데 실패했습니다.',
          isLoading: false,
        })
      }
    },

    fetchStudentProgress: async (studentId: string) => {
      set({ isLoading: true, error: null })
      try {
        const progresses =
          await sparksHandbookService.getStudentProgress(studentId)
        const studentProgresses = new Map(get().studentProgresses)
        studentProgresses.set(studentId, progresses)
        set({ studentProgresses, isLoading: false })
      } catch (error) {
        set({
          error:
            error instanceof Error
              ? error.message
              : '학생 상세 진도를 불러오는데 실패했습니다.',
          isLoading: false,
        })
      }
    },

    fetchAllStudentSummaries: async () => {
      set({ isLoading: true, error: null })
      try {
        const summaries = await sparksHandbookService.getAllStudentSummaries()
        const summariesMap = new Map<string, StudentHandbookSummary>()
        summaries.forEach((summary) => {
          summariesMap.set(summary.studentId, summary)
        })
        set({ studentSummaries: summariesMap, isLoading: false })
      } catch (error) {
        set({
          error:
            error instanceof Error
              ? error.message
              : '모든 학생 진도 요약을 불러오는데 실패했습니다.',
          isLoading: false,
        })
      }
    },

    createJewelSectionProgress: async (
      progressData: JewelSectionProgressFormData,
    ) => {
      const { user } = useAuthStore.getState()
      if (!user?.uid) {
        throw new Error('인증 정보가 없습니다.')
      }

      set({ isLoading: true, error: null })
      try {
        await sparksHandbookService.createJewelSectionProgress(
          progressData,
          user.uid,
        )
        await get().fetchStudentSummary(progressData.studentId)
        await get().fetchStudentProgress(progressData.studentId)
        set({ isLoading: false })
      } catch (error) {
        set({
          error:
            error instanceof Error
              ? error.message
              : '보석 섹션 진도를 등록하는데 실패했습니다.',
          isLoading: false,
        })
        throw error
      }
    },

    createSparksProgress: async (progressData: SparksProgressWrite) => {
      const { user } = useAuthStore.getState()
      if (!user?.uid) {
        throw new Error('인증 정보가 없습니다.')
      }

      set({ isLoading: true, error: null })
      try {
        await sparksHandbookService.createSparksProgress(progressData, user.uid)
        await get().fetchStudentSummary(progressData.studentId)
        await get().fetchStudentProgress(progressData.studentId)
        set({ isLoading: false })
      } catch (error) {
        set({
          error:
            error instanceof Error
              ? error.message
              : '핸드북 진도를 등록하는데 실패했습니다.',
          isLoading: false,
        })
        throw error
      }
    },

    updateSparksProgressDate: async (progressId, studentId, completedDate) => {
      set({ isLoading: true, error: null })
      try {
        await sparksHandbookService.updateSparksProgressDate(progressId, completedDate)
        await get().fetchStudentSummary(studentId)
        await get().fetchStudentProgress(studentId)
        set({ isLoading: false })
      } catch (error) {
        set({
          error:
            error instanceof Error
              ? error.message
              : '진도 날짜를 수정하는데 실패했습니다.',
          isLoading: false,
        })
        throw error
      }
    },

    updateJewelSectionProgress: async () => {
      set({ isLoading: false })
    },

    deleteJewelSectionProgress: async (progressId: string, studentId: string) => {
      set({ isLoading: true, error: null })
      try {
        await sparksHandbookService.deleteJewelSectionProgress(progressId)
        await get().fetchStudentSummary(studentId)
        await get().fetchStudentProgress(studentId)
        set({ isLoading: false })
      } catch (error) {
        set({
          error:
            error instanceof Error
              ? error.message
              : '핸드북 진도 삭제에 실패했습니다.',
          isLoading: false,
        })
        throw error
      }
    },

    getNextSectionToComplete: async (studentId: string) => {
      set({ isLoading: true, error: null })
      try {
        const nextSection =
          await sparksHandbookService.getNextSectionToComplete(studentId)
        set({ isLoading: false })
        return nextSection
      } catch (error) {
        set({
          error:
            error instanceof Error
              ? error.message
              : '다음 섹션 조회에 실패했습니다.',
          isLoading: false,
        })
        throw error
      }
    },

    clearError: () => set({ error: null }),
  }),
)
