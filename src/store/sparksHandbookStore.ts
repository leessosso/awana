import { create } from 'zustand'
import type {
  JewelSectionProgress,
  JewelSectionProgressFormData,
  SparksNextStep,
  SparksProgressWrite,
  StudentHandbookSummary,
} from '../models/SparksHandbookProgress'
import * as sparksHandbookService from '../services/sparksHandbookService'
import {
  assertNotFuture,
  findMatchingProgress,
  nextSparksStep,
  parseSparksProgress,
  sparksStepToWrite,
  summarizeSparksProgress,
  validateSparksProgressWrite,
} from '../lib/sparks/sparksProgressPlan'
import { useAuthStore } from './authStore'

interface SparksHandbookState {
  studentSummaries: Map<string, StudentHandbookSummary>
  studentProgresses: Map<string, JewelSectionProgress[]>
  pendingCounts: Record<string, number>
  isLoading: boolean
  error: string | null

  fetchStudentSummary: (studentId: string) => Promise<void>
  fetchAllStudentSummaries: () => Promise<void>
  fetchStudentProgress: (studentId: string) => Promise<void>
  createJewelSectionProgress: (
    progressData: JewelSectionProgressFormData,
  ) => Promise<void>
  createSparksProgress: (progressData: SparksProgressWrite) => Promise<void>
  completeNextSection: (studentId: string) => Promise<SparksNextStep | null>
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

const progressVersions = new Map<string, number>()
const progressIdAliases = new Map<string, string>()
const studentQueues = new Map<string, Promise<unknown>>()
let initialLoadCount = 0

function bumpVersion(studentId: string) {
  const next = (progressVersions.get(studentId) || 0) + 1
  progressVersions.set(studentId, next)
  return next
}

function resolveProgressId(progressId: string) {
  let current = progressId
  const seen = new Set<string>()
  while (progressIdAliases.has(current) && !seen.has(current)) {
    seen.add(current)
    current = progressIdAliases.get(current) || current
  }
  return current
}

function recordToWrite(record: JewelSectionProgress): SparksProgressWrite | null {
  if (record.kind === 'rank' && record.rankIndex) {
    return {
      studentId: record.studentId,
      handbook: record.handbook,
      kind: 'rank',
      rankIndex: record.rankIndex,
      completedDate: record.completedDate,
    }
  }
  if (record.kind === 'jewel' && record.jewelType && record.section) {
    return {
      studentId: record.studentId,
      handbook: record.handbook,
      kind: 'jewel',
      jewelType: record.jewelType,
      section: record.section,
      completedDate: record.completedDate,
    }
  }
  if (record.kind === 'review' && record.reviewIndex) {
    return {
      studentId: record.studentId,
      handbook: record.handbook,
      kind: 'review',
      reviewIndex: record.reviewIndex,
      completedDate: record.completedDate,
    }
  }
  if (record.kind === 'workbook' && record.workbookTrack && record.workbookIndex) {
    return {
      studentId: record.studentId,
      handbook: record.handbook,
      kind: 'workbook',
      workbookTrack: record.workbookTrack,
      workbookIndex: record.workbookIndex,
      completedDate: record.completedDate,
    }
  }
  return null
}

function mergeServerRecords(
  local: JewelSectionProgress[],
  server: JewelSectionProgress[],
  keepIds: string[],
  removedIds: string[] = [],
) {
  const removed = new Set(removedIds)
  const merged = server.filter((record) => !removed.has(record.id))
  const keep = new Set(keepIds)
  for (const item of local) {
    const write = recordToWrite(item)
    if (!write) continue
    const onServer = findMatchingProgress(server, write)
    if (item.id.startsWith('optimistic:')) {
      if (!onServer) merged.push(item)
      continue
    }
    if (!keep.has(item.id)) continue
    if (!onServer) {
      merged.push(item)
      continue
    }
    if (onServer.completedDate.getTime() !== item.completedDate.getTime()) {
      const index = merged.findIndex((record) => record.id === onServer.id)
      if (index >= 0) merged[index] = { ...onServer, completedDate: item.completedDate }
    }
  }
  return merged
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

function reportMutationError(message: string) {
  useSparksHandbookStore.setState({ error: message })
}

function enqueueStudent<T>(studentId: string, task: () => Promise<T>): Promise<T> {
  const previous = studentQueues.get(studentId) ?? Promise.resolve()
  const run = previous.then(task, task)
  studentQueues.set(
    studentId,
    run.then(
      () => undefined,
      () => undefined,
    ),
  )
  return run
}

function changePending(studentId: string, delta: number) {
  useSparksHandbookStore.setState((state) => {
    const pendingCounts = { ...state.pendingCounts }
    const next = (pendingCounts[studentId] || 0) + delta
    if (next <= 0) delete pendingCounts[studentId]
    else pendingCounts[studentId] = next
    return { pendingCounts }
  })
}

function enqueueMutation<T>(studentId: string, task: () => Promise<T>) {
  return enqueueStudent(studentId, async () => {
    changePending(studentId, 1)
    try {
      return await task()
    } finally {
      changePending(studentId, -1)
    }
  })
}

function beginInitialLoad() {
  initialLoadCount += 1
  useSparksHandbookStore.setState({ isLoading: true, error: null })
}

function endInitialLoad() {
  initialLoadCount = Math.max(0, initialLoadCount - 1)
  if (initialLoadCount === 0) {
    useSparksHandbookStore.setState({ isLoading: false })
  }
}

function toOptimisticRecord(data: SparksProgressWrite, completedBy: string) {
  const parsed = parseSparksProgress({
    id: `optimistic:${crypto.randomUUID()}`,
    studentId: data.studentId,
    handbook: data.handbook,
    kind: data.kind,
    completedDate: data.completedDate,
    completedBy,
    jewelType: data.kind === 'jewel' ? data.jewelType : undefined,
    sectionMajor: data.kind === 'jewel' ? data.section.major : undefined,
    sectionMinor: data.kind === 'jewel' ? data.section.minor : undefined,
    rankIndex: data.kind === 'rank' ? data.rankIndex : undefined,
    reviewIndex: data.kind === 'review' ? data.reviewIndex : undefined,
    workbookTrack: data.kind === 'workbook' ? data.workbookTrack : undefined,
    workbookIndex: data.kind === 'workbook' ? data.workbookIndex : undefined,
  })
  if (!parsed) throw new Error('진도 기록을 만들지 못했습니다.')
  return parsed
}

export const useSparksHandbookStore = create<SparksHandbookState>((set, get) => {
  const commitRecords = (studentId: string, records: JewelSectionProgress[]) => {
    const studentProgresses = new Map(get().studentProgresses)
    studentProgresses.set(studentId, records)
    const studentSummaries = new Map(get().studentSummaries)
    studentSummaries.set(studentId, summarizeSparksProgress(studentId, records))
    set({ studentProgresses, studentSummaries })
  }

  const refreshStudent = async (
    studentId: string,
    version: number,
    keepIds: string[],
    removedIds: string[] = [],
  ) => {
    try {
      const serverRecords = await sparksHandbookService.getStudentProgress(studentId)
      if ((progressVersions.get(studentId) || 0) !== version) return
      const local = get().studentProgresses.get(studentId) || []
      commitRecords(studentId, mergeServerRecords(local, serverRecords, keepIds, removedIds))
    } catch (error) {
      console.error('핸드북 진도 동기화 실패:', error)
    }
  }

  const applyServerProgress = async (studentId: string, showInitial: boolean) => {
    if (showInitial) beginInitialLoad()
    const seen = progressVersions.get(studentId) || 0
    try {
      const progresses = await sparksHandbookService.getStudentProgress(studentId)
      if ((progressVersions.get(studentId) || 0) !== seen) return
      commitRecords(studentId, progresses)
    } catch (error) {
      set({
        error: errorMessage(error, '학생 상세 진도를 불러오는데 실패했습니다.'),
      })
    } finally {
      if (showInitial) endInitialLoad()
    }
  }

  const createInner = async (progressData: SparksProgressWrite) => {
    const previous = get().studentProgresses.get(progressData.studentId) || []
    let version = 0
    let optimisticId = ''
    try {
      const { user } = useAuthStore.getState()
      if (!user?.uid) throw new Error('인증 정보가 없습니다.')
      validateSparksProgressWrite(progressData)
      if (findMatchingProgress(previous, progressData)) return

      version = bumpVersion(progressData.studentId)
      const optimistic = toOptimisticRecord(progressData, user.uid)
      optimisticId = optimistic.id
      commitRecords(progressData.studentId, [...previous, optimistic])
      set({ error: null })

      const saved = await sparksHandbookService.createSparksProgress(progressData, user.uid)
      progressIdAliases.set(optimistic.id, saved.id)
      if ((progressVersions.get(progressData.studentId) || 0) === version) {
        const current = get().studentProgresses.get(progressData.studentId) || []
        const replaced = current.map((record) => (record.id === optimistic.id ? saved : record))
        const seen = new Set<string>()
        commitRecords(
          progressData.studentId,
          replaced.filter((record) => {
            if (seen.has(record.id)) return false
            seen.add(record.id)
            return true
          }),
        )
      }
      await refreshStudent(progressData.studentId, version, [saved.id])
    } catch (error) {
      if (version && (progressVersions.get(progressData.studentId) || 0) === version) {
        commitRecords(progressData.studentId, previous)
      } else if (optimisticId) {
        const current = get().studentProgresses.get(progressData.studentId) || []
        commitRecords(
          progressData.studentId,
          current.filter((record) => record.id !== optimisticId),
        )
      }
      reportMutationError(errorMessage(error, '핸드북 진도를 등록하는데 실패했습니다.'))
      throw error
    }
  }

  const updateDateInner = async (progressId: string, studentId: string, completedDate: Date) => {
    const previous = get().studentProgresses.get(studentId) || []
    let version = 0
    try {
      assertNotFuture(completedDate)
      const resolvedId = resolveProgressId(progressId)
      const current = previous.find((record) => record.id === resolvedId)
      if (!current) throw new Error('진도 기록을 찾을 수 없습니다.')

      version = bumpVersion(studentId)
      commitRecords(
        studentId,
        previous.map((record) =>
          record.id === resolvedId ? { ...record, completedDate } : record,
        ),
      )
      set({ error: null })

      if (!resolvedId.startsWith('optimistic:')) {
        await sparksHandbookService.updateSparksProgressDate(resolvedId, completedDate)
      }
      await refreshStudent(studentId, version, [resolvedId])
    } catch (error) {
      if (version && (progressVersions.get(studentId) || 0) === version) {
        commitRecords(studentId, previous)
      }
      reportMutationError(errorMessage(error, '진도 날짜를 수정하는데 실패했습니다.'))
      throw error
    }
  }

  const deleteInner = async (progressId: string, studentId: string) => {
    const previous = get().studentProgresses.get(studentId) || []
    let version = 0
    let resolvedId = ''
    try {
      resolvedId = resolveProgressId(progressId)
      if (!previous.some((record) => record.id === resolvedId)) {
        throw new Error('진도 기록을 찾을 수 없습니다.')
      }

      version = bumpVersion(studentId)
      commitRecords(
        studentId,
        previous.filter((record) => record.id !== resolvedId),
      )
      set({ error: null })

      if (!resolvedId.startsWith('optimistic:')) {
        await sparksHandbookService.deleteJewelSectionProgress(resolvedId)
      }
      await refreshStudent(studentId, version, [], [resolvedId])
    } catch (error) {
      if (version && (progressVersions.get(studentId) || 0) === version) {
        commitRecords(studentId, previous)
      }
      reportMutationError(errorMessage(error, '핸드북 진도 삭제에 실패했습니다.'))
      throw error
    }
  }

  return {
    studentSummaries: new Map(),
    studentProgresses: new Map(),
    pendingCounts: {},
    isLoading: false,
    error: null,

    fetchStudentSummary: async (studentId: string) => {
      const hasExisting =
        get().studentSummaries.has(studentId) || get().studentProgresses.has(studentId)
      await applyServerProgress(studentId, !hasExisting)
    },

    fetchStudentProgress: async (studentId: string) => {
      await applyServerProgress(studentId, !get().studentProgresses.has(studentId))
    },

    fetchAllStudentSummaries: async () => {
      const hasExisting = get().studentSummaries.size > 0
      if (!hasExisting) beginInitialLoad()
      try {
        const summaries = await sparksHandbookService.getAllStudentSummaries()
        set((state) => {
          const summariesMap = new Map(state.studentSummaries)
          summaries.forEach((summary) => {
            if ((progressVersions.get(summary.studentId) || 0) === 0) {
              summariesMap.set(summary.studentId, summary)
            }
          })
          return { studentSummaries: summariesMap }
        })
      } catch (error) {
        set({
          error: errorMessage(error, '모든 학생 진도 요약을 불러오는데 실패했습니다.'),
        })
      } finally {
        if (!hasExisting) endInitialLoad()
      }
    },

    createJewelSectionProgress: async (progressData) => {
      await enqueueMutation(progressData.studentId, () =>
        createInner({
          studentId: progressData.studentId,
          handbook: progressData.handbook,
          kind: 'jewel',
          jewelType: progressData.jewelType,
          section: progressData.section,
          completedDate: progressData.completedDate,
        }),
      )
    },

    createSparksProgress: (progressData) =>
      enqueueMutation(progressData.studentId, () => createInner(progressData)),

    completeNextSection: (studentId) =>
      enqueueMutation(studentId, async () => {
        const records = get().studentProgresses.get(studentId) || []
        const next = nextSparksStep(records)
        if (!next) return null
        await createInner(sparksStepToWrite(studentId, next, new Date()))
        return next
      }),

    updateSparksProgressDate: (progressId, studentId, completedDate) =>
      enqueueMutation(studentId, () => updateDateInner(progressId, studentId, completedDate)),

    updateJewelSectionProgress: async () => {},

    deleteJewelSectionProgress: (progressId, studentId) =>
      enqueueMutation(studentId, () => deleteInner(progressId, studentId)),

    getNextSectionToComplete: async (studentId) => {
      if (get().studentProgresses.has(studentId)) {
        return nextSparksStep(get().studentProgresses.get(studentId) || [])
      }
      try {
        const progresses = await sparksHandbookService.getStudentProgress(studentId)
        return nextSparksStep(progresses)
      } catch (error) {
        set({
          error: errorMessage(error, '다음 섹션 조회에 실패했습니다.'),
        })
        throw error
      }
    },

    clearError: () => set({ error: null }),
  }
})
