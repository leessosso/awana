import {
  collection,
  doc,
  addDoc,
  deleteDoc,
  getDocs,
  query,
  updateDoc,
  where,
  Timestamp,
  type DocumentData,
} from 'firebase/firestore'
import { db, isFirebaseConfigured } from '../config/firebase'
import { JewelType, SparksHandbook } from '../models/SparksHandbookProgress'
import type {
  JewelSectionProgress,
  JewelSectionProgressFormData,
  SparksProgressWrite,
  StudentHandbookSummary,
} from '../models/SparksHandbookProgress'
import { generateJewelSections } from '../constants/sparksHandbooks'
import {
  findMatchingProgress,
  isJewelProgress,
  nextSparksStep,
  parseSparksProgress,
  summarizeSparksProgress,
  validateSparksProgressWrite,
  assertNotFuture,
} from '../lib/sparks/sparksProgressPlan'

function requireDb() {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다. Firebase 프로젝트를 설정해주세요.')
  }
  return db
}

function readDate(value: unknown) {
  if (value instanceof Timestamp) return value.toDate()
  if (value instanceof Date) return value
  return new Date(value as string)
}

function fromDocument(id: string, data: DocumentData): JewelSectionProgress | null {
  return parseSparksProgress({
    id,
    studentId: data.studentId,
    handbook: data.handbook,
    kind: data.kind,
    completedDate: readDate(data.completedDate),
    completedBy: data.completedBy,
    jewelType: data.jewelType,
    sectionMajor: data.sectionMajor,
    sectionMinor: data.sectionMinor,
    rankIndex: data.rankIndex,
    reviewIndex: data.reviewIndex,
    reviewLabel: data.reviewLabel,
    workbookTrack: data.workbookTrack,
    workbookIndex: data.workbookIndex,
  })
}

function toDocument(data: SparksProgressWrite, completedBy: string) {
  const document: Record<string, unknown> = {
    studentId: data.studentId,
    handbook: data.handbook,
    kind: data.kind,
    completedDate: Timestamp.fromDate(data.completedDate),
    completedBy,
  }
  if (data.kind === 'rank') document.rankIndex = data.rankIndex
  if (data.kind === 'jewel') {
    document.jewelType = data.jewelType
    document.sectionMajor = data.section.major
    document.sectionMinor = data.section.minor
  }
  if (data.kind === 'review') document.reviewIndex = data.reviewIndex
  if (data.kind === 'workbook') {
    document.workbookTrack = data.workbookTrack
    document.workbookIndex = data.workbookIndex
  }
  return document
}

export async function createSparksProgress(
  progressData: SparksProgressWrite,
  completedBy: string,
): Promise<JewelSectionProgress> {
  const database = requireDb()
  validateSparksProgressWrite(progressData)

  const existingRecords = await getStudentProgress(progressData.studentId)
  const existing = findMatchingProgress(existingRecords, progressData)
  if (existing) return existing

  try {
    const docRef = await addDoc(
      collection(database, 'sparksHandbookProgress'),
      toDocument(progressData, completedBy),
    )
    const saved = fromDocument(docRef.id, {
      ...toDocument(progressData, completedBy),
      completedDate: Timestamp.fromDate(progressData.completedDate),
    })
    if (!saved) throw new Error('진도 기록을 저장하지 못했습니다.')
    return saved
  } catch (error) {
    console.error('핸드북 진도 기록 생성 실패:', error)
    throw error
  }
}

export async function createJewelSectionProgress(
  progressData: JewelSectionProgressFormData,
  completedBy: string,
): Promise<JewelSectionProgress> {
  return createSparksProgress(
    {
      studentId: progressData.studentId,
      handbook: progressData.handbook,
      kind: 'jewel',
      jewelType: progressData.jewelType,
      section: progressData.section,
      completedDate: progressData.completedDate,
    },
    completedBy,
  )
}

export async function updateSparksProgressDate(progressId: string, completedDate: Date): Promise<void> {
  const database = requireDb()
  assertNotFuture(completedDate)
  try {
    await updateDoc(doc(database, 'sparksHandbookProgress', progressId), {
      completedDate: Timestamp.fromDate(completedDate),
    })
  } catch (error) {
    console.error('핸드북 진도 날짜 수정 실패:', error)
    throw error
  }
}

export async function deleteJewelSectionProgress(progressId: string): Promise<void> {
  const database = requireDb()
  try {
    await deleteDoc(doc(database, 'sparksHandbookProgress', progressId))
  } catch (error) {
    console.error('핸드북 진도 삭제 실패:', error)
    throw error
  }
}

export async function getStudentProgress(studentId: string): Promise<JewelSectionProgress[]> {
  if (!isFirebaseConfigured() || !db) return []

  try {
    const snapshot = await getDocs(
      query(collection(db, 'sparksHandbookProgress'), where('studentId', '==', studentId)),
    )
    const progresses: JewelSectionProgress[] = []
    snapshot.forEach((item) => {
      const parsed = fromDocument(item.id, item.data())
      if (parsed) progresses.push(parsed)
    })
    return progresses.sort((left, right) => left.completedDate.getTime() - right.completedDate.getTime())
  } catch (error) {
    console.error('학생 상세 진도 조회 실패:', error)
    throw error
  }
}

export async function getStudentHandbookSummary(studentId: string): Promise<StudentHandbookSummary> {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }
  try {
    const progresses = await getStudentProgress(studentId)
    return summarizeSparksProgress(studentId, progresses)
  } catch (error) {
    console.error('학생 핸드북 진도 요약 조회 실패:', error)
    throw error
  }
}

export function calculateHandbookSummary(
  studentId: string,
  progresses: JewelSectionProgress[],
): StudentHandbookSummary {
  return summarizeSparksProgress(studentId, progresses)
}

export async function getHandbookCompletionStatus(
  studentId: string,
  handbook: SparksHandbook,
): Promise<Map<string, boolean>> {
  const completionMap = new Map<string, boolean>()
  try {
    const progresses = await getStudentProgress(studentId)
    const handbookProgresses = progresses.filter((progress) => progress.handbook === handbook)
    ;[JewelType.RED, JewelType.GREEN].forEach((jewelType) => {
      generateJewelSections().forEach((section) => {
        const isCompleted = handbookProgresses.some(
          (progress) =>
            isJewelProgress(progress) &&
            progress.jewelType === jewelType &&
            progress.section.major === section.major &&
            progress.section.minor === section.minor,
        )
        completionMap.set(`${jewelType}-${section.major}-${section.minor}`, isCompleted)
      })
    })
  } catch (error) {
    console.error('핸드북 완료 상태 조회 실패:', error)
  }
  return completionMap
}

export async function getNextSectionToComplete(studentId: string) {
  try {
    const progresses = await getStudentProgress(studentId)
    return nextSparksStep(progresses)
  } catch (error) {
    console.error('다음 섹션 조회 실패:', error)
    return null
  }
}

export async function getAllStudentSummaries(): Promise<StudentHandbookSummary[]> {
  if (!isFirebaseConfigured() || !db) return []

  try {
    const snapshot = await getDocs(collection(db, 'sparksHandbookProgress'))
    const studentProgressMap = new Map<string, JewelSectionProgress[]>()
    snapshot.forEach((item) => {
      const parsed = fromDocument(item.id, item.data())
      if (!parsed) return
      const list = studentProgressMap.get(parsed.studentId) || []
      list.push(parsed)
      studentProgressMap.set(parsed.studentId, list)
    })

    const summaries: StudentHandbookSummary[] = []
    for (const [studentId, progresses] of studentProgressMap) {
      summaries.push(summarizeSparksProgress(studentId, progresses))
    }
    return summaries
  } catch (error) {
    console.error('모든 학생 진도 요약 조회 실패:', error)
    throw error
  }
}
