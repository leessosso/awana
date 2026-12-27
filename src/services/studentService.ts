import {
  collection,
  doc,
  addDoc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  Timestamp,
  deleteField,
  writeBatch,
} from 'firebase/firestore'
import { db, isFirebaseConfigured } from '../config/firebase'
import type {
  ParentRelation,
  SparksAgeBand,
  Student,
  StudentFormData,
} from '../models/Student'
import type { TeacherTeam } from '../models/User'
import { koreanDateKey } from '../utils/date'
import {
  createVisitRecord,
  savePrivateProfile,
} from './studentPrivateService'

function parseRelation(value: unknown): ParentRelation | undefined {
  if (value === 'father' || value === 'mother' || value === 'other') return value
  return undefined
}

function parseAgeBand(value: unknown): SparksAgeBand | undefined {
  if (value === 'age7' || value === 'grade1' || value === 'grade2') return value
  return undefined
}

function parseDate(value: unknown): Date | undefined {
  if (!value) return undefined
  if (value instanceof Timestamp) return value.toDate()
  const date = new Date(value as string)
  return Number.isNaN(date.getTime()) ? undefined : date
}

function parseMarks(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== 'object') return undefined
  const marks: Record<string, string> = {}
  Object.entries(value as Record<string, unknown>).forEach(([key, entry]) => {
    if (typeof entry === 'string' && entry.trim()) marks[key] = entry
  })
  return marks
}

function writeCardProfile(
  target: Record<string, unknown>,
  studentData: Partial<StudentFormData>,
  asUpdate = false,
) {
  const textFields = [
    'churchName',
    'postalCode',
    'email',
    'homePhone',
    'studentPhone',
    'referrer',
    'futureHope',
  ] as const

  textFields.forEach((field) => {
    if (studentData[field] === undefined) return
    const value = studentData[field]?.trim()
    if (value) target[field] = value
    else if (asUpdate) target[field] = deleteField()
  })

  if (studentData.parentRelation) {
    target.parentRelation = studentData.parentRelation
  } else if (asUpdate && studentData.parentRelation !== undefined) {
    target.parentRelation = deleteField()
  }
  if (studentData.sparksAgeBand) {
    target.sparksAgeBand = studentData.sparksAgeBand
  } else if (asUpdate && studentData.sparksAgeBand !== undefined) {
    target.sparksAgeBand = deleteField()
  }
  if (studentData.clubRegisteredDate) {
    target.clubRegisteredDate = Timestamp.fromDate(studentData.clubRegisteredDate)
  } else if (asUpdate && studentData.clubRegisteredDate !== undefined) {
    target.clubRegisteredDate = deleteField()
  }
  if (studentData.achievementMarks !== undefined) {
    target.achievementMarks = studentData.achievementMarks
  }
}

function readCardProfile(data: Record<string, unknown>) {
  return {
    churchName: typeof data.churchName === 'string' ? data.churchName : undefined,
    postalCode: typeof data.postalCode === 'string' ? data.postalCode : undefined,
    parentRelation: parseRelation(data.parentRelation),
    email: typeof data.email === 'string' ? data.email : undefined,
    homePhone: typeof data.homePhone === 'string' ? data.homePhone : undefined,
    studentPhone: typeof data.studentPhone === 'string' ? data.studentPhone : undefined,
    referrer: typeof data.referrer === 'string' ? data.referrer : undefined,
    futureHope: typeof data.futureHope === 'string' ? data.futureHope : undefined,
    clubRegisteredDate: parseDate(data.clubRegisteredDate),
    sparksAgeBand: parseAgeBand(data.sparksAgeBand),
    achievementMarks: parseMarks(data.achievementMarks),
  }
}

function parseTeam(value: unknown): TeacherTeam | undefined {
  if (
    value === 'green' ||
    value === 'yellow' ||
    value === 'blue' ||
    value === 'red'
  ) {
    return value
  }
  return undefined
}

// Firestore 문서 타입 정의 (주석 처리 - 현재 사용하지 않음)
// interface StudentDocument {
//   name: string;
//   photoURL?: string;
//   club: string; // Club enum 값
//   grade: number;
//   gender: 'male' | 'female';
//   birthDate?: Timestamp;
//   createdAt: Timestamp;
//   createdBy: string;
//   churchId: string;
//   assignedTeacherId?: string;
//   tempAssignedTeacherId?: string;
//   tempAssignedUntil?: Timestamp;

//   // 추가 정보
//   parentName?: string;
//   parentPhone?: string;
//   address?: string;
// }

export async function processStudentData(docId: string, data: any): Promise<Student> {
    if (!isFirebaseConfigured() || !db) {
      throw new Error('Firebase가 설정되지 않았습니다.')
    }

    const now = new Date()
    let tempAssignedTeacherId = data.tempAssignedTeacherId || undefined
    let tempAssignedUntil = data.tempAssignedUntil
      ? data.tempAssignedUntil instanceof Timestamp
        ? data.tempAssignedUntil.toDate()
        : new Date(data.tempAssignedUntil)
      : undefined

    // 임시 배정 기간이 만료되었는지 확인
    if (tempAssignedTeacherId && tempAssignedUntil && tempAssignedUntil < now) {
      // 화면에서는 만료된 임시 배정을 빼 둔다.
      // DB 정리는 관리자급만 성공한다. 일반 교사에게 이 필드를 열면 임시 배정 자체를 바꿀 수 있다.
      try {
        await updateDoc(doc(db, 'students', docId), {
          tempAssignedTeacherId: deleteField(),
          tempAssignedUntil: deleteField(),
        })
      } catch (error) {
        const code =
          error && typeof error === 'object' && 'code' in error
            ? String(error.code)
            : ''
        if (code !== 'permission-denied') {
          console.error(`학생 ${data.name}의 임시 배정 정보 정리 실패:`, error)
        }
      }
      tempAssignedTeacherId = undefined
      tempAssignedUntil = undefined
    }

    return {
      id: docId,
      name: data.name,
      photoURL: data.photoURL || undefined,
      club: data.club,
      grade: data.grade,
      gender: data.gender,
      birthDate: data.birthDate
        ? data.birthDate instanceof Timestamp
          ? data.birthDate.toDate()
          : new Date(data.birthDate)
        : undefined,
      createdAt:
        data.createdAt instanceof Timestamp
          ? data.createdAt.toDate()
          : new Date(data.createdAt),
      createdBy: data.createdBy,
      assignedTeacherId: data.assignedTeacherId || undefined,
      team: parseTeam(data.team),
      tempAssignedTeacherId,
      tempAssignedUntil,
      parentName: data.parentName || undefined,
      parentPhone: data.parentPhone || undefined,
      address: data.address || undefined,
      visitNote: data.visitNote || undefined,
      specialNote: data.specialNote || undefined,
      isActive: typeof data.isActive === 'boolean' ? data.isActive : undefined,
      ...readCardProfile(data),
    } as Student
  }

export async function createStudent(
    studentData: StudentFormData,
    createdBy: string,
  ): Promise<Student> {
    if (!isFirebaseConfigured() || !db) {
      throw new Error(
        'Firebase가 설정되지 않았습니다. Firebase 프로젝트를 설정해주세요.',
      )
    }

    try {
      // Firestore에 저장할 데이터 생성 (undefined 값들은 제외)
      const docData: any = {
        name: studentData.name,
        club: studentData.club,
        grade: studentData.grade,
        gender: studentData.gender,
        createdAt: Timestamp.now(),
        createdBy,
      }

      // 선택적 필드들 추가 (undefined가 아닌 경우만)
      if (studentData.photoURL) {
        docData.photoURL = studentData.photoURL
      }
      if (studentData.assignedTeacherId) {
        docData.assignedTeacherId = studentData.assignedTeacherId
      }
      if (studentData.team) {
        docData.team = studentData.team
      }
      if (studentData.tempAssignedTeacherId) {
        docData.tempAssignedTeacherId = studentData.tempAssignedTeacherId
      }
      if (studentData.birthDate) {
        docData.birthDate = Timestamp.fromDate(studentData.birthDate)
      }
      if (studentData.tempAssignedUntil) {
        docData.tempAssignedUntil = Timestamp.fromDate(
          studentData.tempAssignedUntil,
        )
      }
      if (studentData.parentName) {
        docData.parentName = studentData.parentName
      }
      if (studentData.parentPhone) {
        docData.parentPhone = studentData.parentPhone
      }
      writeCardProfile(docData, studentData)

      const docRef = await addDoc(collection(db, 'students'), docData)
      const address = studentData.address?.trim()
      const specialNote = studentData.specialNote?.trim()
      if (address || specialNote) {
        await savePrivateProfile(
          docRef.id,
          {
            ...(address ? { address } : {}),
            ...(specialNote ? { specialNote } : {}),
          },
          createdBy,
        )
      }
      if (studentData.visitNote?.trim()) {
        await createVisitRecord(docRef.id, {
          target: '기존 메모',
          date: koreanDateKey(),
          content: studentData.visitNote.trim(),
          authorUid: createdBy,
          authorName: '학생 등록',
        })
      }

      const student: Student = {
        id: docRef.id,
        name: studentData.name,
        photoURL: studentData.photoURL,
        club: studentData.club,
        grade: studentData.grade,
        gender: studentData.gender,
        birthDate: studentData.birthDate,
        createdAt: new Date(),
        createdBy,
        assignedTeacherId: studentData.assignedTeacherId,
        team: studentData.team,
        tempAssignedTeacherId: studentData.tempAssignedTeacherId,
        tempAssignedUntil: studentData.tempAssignedUntil,
        parentName: studentData.parentName,
        parentPhone: studentData.parentPhone,
        address: studentData.address,
        visitNote: studentData.visitNote,
        specialNote: studentData.specialNote,
        churchName: studentData.churchName,
        postalCode: studentData.postalCode,
        parentRelation: studentData.parentRelation,
        email: studentData.email,
        homePhone: studentData.homePhone,
        studentPhone: studentData.studentPhone,
        referrer: studentData.referrer,
        futureHope: studentData.futureHope,
        clubRegisteredDate: studentData.clubRegisteredDate,
        sparksAgeBand: studentData.sparksAgeBand,
        achievementMarks: studentData.achievementMarks,
      }

      return student
    } catch (error) {
      console.error('학생 등록 실패:', error)
      throw error
    }
  }

export async function updateStudent(
    studentId: string,
    studentData: Partial<StudentFormData>,
    actorUid?: string,
  ): Promise<void> {
    if (!isFirebaseConfigured() || !db) {
      throw new Error(
        'Firebase가 설정되지 않았습니다. Firebase 프로젝트를 설정해주세요.',
      )
    }

    try {
      // Firestore에 저장할 데이터 생성 (undefined 값들은 제외)
      const updateData: any = {}

      // 필드별로 undefined가 아닌 경우만 추가
      if (studentData.name !== undefined) {
        updateData.name = studentData.name
      }
      if (studentData.club !== undefined) {
        updateData.club = studentData.club
      }
      if (studentData.grade !== undefined) {
        updateData.grade = studentData.grade
      }
      if (studentData.gender !== undefined) {
        updateData.gender = studentData.gender
      }
      if (studentData.photoURL !== undefined) {
        updateData.photoURL = studentData.photoURL
      }
      if (studentData.assignedTeacherId !== undefined) {
        updateData.assignedTeacherId =
          studentData.assignedTeacherId || deleteField()
      }
      if ('team' in studentData) {
        updateData.team = studentData.team || deleteField()
      }
      if ('tempAssignedTeacherId' in studentData) {
        updateData.tempAssignedTeacherId =
          studentData.tempAssignedTeacherId || deleteField()
      }
      if (studentData.birthDate !== undefined) {
        updateData.birthDate = studentData.birthDate
          ? Timestamp.fromDate(studentData.birthDate)
          : deleteField()
      }
      if ('tempAssignedUntil' in studentData) {
        updateData.tempAssignedUntil = studentData.tempAssignedUntil
          ? Timestamp.fromDate(studentData.tempAssignedUntil)
          : deleteField()
      }
      if (studentData.parentName !== undefined) {
        updateData.parentName = studentData.parentName || deleteField()
      }
      if (studentData.parentPhone !== undefined) {
        updateData.parentPhone = studentData.parentPhone || deleteField()
      }
      const privateProfile: { address?: string; specialNote?: string } = {}
      if (studentData.address !== undefined) {
        privateProfile.address = studentData.address
        updateData.address = deleteField()
      }
      if (studentData.specialNote !== undefined) {
        privateProfile.specialNote = studentData.specialNote
        updateData.specialNote = deleteField()
      }
      writeCardProfile(updateData, studentData, true)

      if (privateProfile.address !== undefined || privateProfile.specialNote !== undefined) {
        if (!actorUid) {
          throw new Error('학생 정보를 저장할 권한이 없습니다.')
        }
        await savePrivateProfile(studentId, privateProfile, actorUid)
      }

      if (Object.keys(updateData).length > 0) {
        await updateDoc(doc(db, 'students', studentId), updateData)
      }
    } catch (error) {
      console.error('학생 정보 수정 실패:', error)
      throw error
    }
  }

export async function deleteStudent(studentId: string): Promise<void> {
    if (!isFirebaseConfigured() || !db) {
      throw new Error(
        'Firebase가 설정되지 않았습니다. Firebase 프로젝트를 설정해주세요.',
      )
    }

    try {
      const privateSnap = await getDocs(
        collection(db, 'students', studentId, 'private'),
      )
      const visitSnap = await getDocs(
        collection(db, 'students', studentId, 'visitRecords'),
      )
      const photoSnap = await getDocs(
        collection(db, 'students', studentId, 'photo'),
      )
      const batch = writeBatch(db)
      privateSnap.docs.forEach((item) => batch.delete(item.ref))
      visitSnap.docs.forEach((item) => batch.delete(item.ref))
      photoSnap.docs.forEach((item) => batch.delete(item.ref))
      batch.delete(doc(db, 'students', studentId))
      await batch.commit()
    } catch (error) {
      console.error('학생 삭제 실패:', error)
      throw error
    }
  }

export async function setAchievementMark(
  studentId: string,
  key: string,
  value: string | null,
): Promise<void> {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }
  if (!/^[a-z0-9_]+$/.test(key)) {
    throw new Error('기록 칸 이름이 올바르지 않습니다.')
  }
  await updateDoc(doc(db, 'students', studentId), {
    [`achievementMarks.${key}`]: value ? value : deleteField(),
    achievementMarkPatchKey: key,
  })
}

export async function getStudent(studentId: string): Promise<Student | null> {
    if (!isFirebaseConfigured() || !db) {
      return null
    }

    try {
      const docSnap = await getDoc(doc(db, 'students', studentId))
      if (!docSnap.exists()) {
        return null
      }

      return processStudentData(docSnap.id, docSnap.data())
    } catch (error) {
      console.error('학생 정보 가져오기 실패:', error)
      throw error
    }
  }

export async function getStudents(teacherId?: string): Promise<Student[]> {
    if (!isFirebaseConfigured() || !db) {
      return []
    }

    try {
      const isActiveTempAssignment = (data: Record<string, unknown>) => {
        const tempAssignedTeacherId = data.tempAssignedTeacherId as
          | string
          | undefined
        if (!tempAssignedTeacherId) return false

        const rawTempAssignedUntil = data.tempAssignedUntil as
          | Timestamp
          | Date
          | string
          | undefined
        const tempUntil = rawTempAssignedUntil
          ? rawTempAssignedUntil instanceof Timestamp
            ? rawTempAssignedUntil.toDate()
            : new Date(rawTempAssignedUntil)
          : undefined
        const now = new Date()

        return !tempUntil || tempUntil >= now
      }

      // 담당 선생님이 지정된 경우
      if (teacherId) {
        // 원래 담당 선생님의 학생들 조회
        const assignedQuery = query(
          collection(db, 'students'),
          where('assignedTeacherId', '==', teacherId),
        )

        // 임시 담당 선생님의 학생들 조회 (임시 담당 종료일이 아직 지나지 않은 경우만)
        const tempAssignedQuery = query(
          collection(db, 'students'),
          where('tempAssignedTeacherId', '==', teacherId),
        )

        const [assignedSnapshot, tempAssignedSnapshot] = await Promise.all([
          getDocs(assignedQuery),
          getDocs(tempAssignedQuery),
        ])

        // 두 결과를 합치고 중복 제거
        const studentMap = new Map<string, Student>()

        // assignedSnapshot 처리 (병렬 처리)
        const assignedPromises = assignedSnapshot.docs.map(async (doc) => {
          const data = doc.data()
          const hasActiveTempAssignment = isActiveTempAssignment(data)
          const isTemporarilyAssignedToAnotherTeacher =
            hasActiveTempAssignment && data.tempAssignedTeacherId !== teacherId

          if (isTemporarilyAssignedToAnotherTeacher) {
            return
          }

          const processedStudent = await processStudentData(doc.id, data)
          studentMap.set(doc.id, processedStudent)
        })

        // tempAssignedSnapshot 처리 (임시 담당 기간 확인 후 처리)
        const tempPromises = tempAssignedSnapshot.docs.map(async (doc) => {
          const data = doc.data()
          if (!isActiveTempAssignment(data)) return
          const processedStudent = await processStudentData(doc.id, data)
          studentMap.set(doc.id, processedStudent)
        })

        await Promise.all([...assignedPromises, ...tempPromises])

        return Array.from(studentMap.values()) as Student[]
      } else {
        // 담당 선생님이 없으면 모든 학생 조회 (관리자)
        const querySnapshot = await getDocs(collection(db, 'students'))

        // 각 학생 데이터를 병렬로 처리
        const studentPromises = querySnapshot.docs.map(async (doc) => {
          const data = doc.data()
          return await processStudentData(doc.id, data)
        })

        return await Promise.all(studentPromises)
      }
    } catch (error) {
      console.error('학생 목록 가져오기 실패:', error)
      throw error
    }
  }

export async function getStudentsByClub(club: string): Promise<Student[]> {
    if (!isFirebaseConfigured() || !db) {
      return []
    }

    try {
      const q = query(
        collection(db, 'students'),
        where('club', '==', club),
      )
      const querySnapshot = await getDocs(q)

      // 각 학생 데이터를 병렬로 처리
      const studentPromises = querySnapshot.docs.map(async (doc) => {
        const data = doc.data()
        return await processStudentData(doc.id, data)
      })

      return await Promise.all(studentPromises)
    } catch (error) {
      console.error('클럽별 학생 목록 가져오기 실패:', error)
      throw error
    }
  }


/** 일괄 등록 한 행. 검증을 통과한 값만 들어온다. */
export interface BulkStudentInput {
  rowNumber: number
  name: string
  club: Student['club']
  grade: number
  gender: 'male' | 'female'
  birthDate?: Date
  team?: TeacherTeam
  assignedTeacherId?: string
  parentName?: string
  parentPhone?: string
  address?: string
  specialNote?: string
}

export interface BulkStudentRowResult {
  rowNumber: number
  ok: boolean
  studentId?: string
  error?: string
}

/** 학생 한 명이 최대 2건(학생 문서 + 비공개 프로필)을 쓰므로 200명씩 나눈다. */
export const BULK_STUDENT_CHUNK_SIZE = 200

function bulkStudentDocData(input: BulkStudentInput, createdBy: string) {
  // createStudent와 같은 필드만 쓴다. 주소·특이사항·심방 메모는 학생 문서에 넣지 않는다.
  const docData: Record<string, unknown> = {
    name: input.name,
    club: input.club,
    grade: input.grade,
    gender: input.gender,
    createdAt: Timestamp.now(),
    createdBy,
  }
  if (input.assignedTeacherId) docData.assignedTeacherId = input.assignedTeacherId
  if (input.team) docData.team = input.team
  if (input.birthDate) docData.birthDate = Timestamp.fromDate(input.birthDate)
  if (input.parentName) docData.parentName = input.parentName
  if (input.parentPhone) docData.parentPhone = input.parentPhone
  return docData
}

/**
 * 학생을 writeBatch로 묶어 등록한다.
 * 주소나 특이사항이 있으면 students/{id}/private/profile 을 같은 배치에 함께 쓴다.
 * 배치 하나가 실패하면 그 배치의 행만 실패로 기록하고 다음 배치를 계속한다.
 */
export async function bulkCreateStudents(
  inputs: BulkStudentInput[],
  createdBy: string,
  onProgress?: (done: number, total: number) => void,
): Promise<BulkStudentRowResult[]> {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다. Firebase 프로젝트를 설정해주세요.')
  }
  const database = db
  const results: BulkStudentRowResult[] = []
  let done = 0
  onProgress?.(0, inputs.length)

  for (let start = 0; start < inputs.length; start += BULK_STUDENT_CHUNK_SIZE) {
    const chunk = inputs.slice(start, start + BULK_STUDENT_CHUNK_SIZE)
    const batch = writeBatch(database)
    const ids: string[] = []
    chunk.forEach((input) => {
      const studentRef = doc(collection(database, 'students'))
      ids.push(studentRef.id)
      batch.set(studentRef, bulkStudentDocData(input, createdBy))
      const address = input.address?.trim()
      const specialNote = input.specialNote?.trim()
      if (address || specialNote) {
        batch.set(doc(database, 'students', studentRef.id, 'private', 'profile'), {
          ...(address ? { address } : {}),
          ...(specialNote ? { specialNote } : {}),
          updatedAt: Timestamp.now(),
          updatedBy: createdBy,
        })
      }
    })
    try {
      await batch.commit()
      chunk.forEach((input, index) => {
        results.push({ rowNumber: input.rowNumber, ok: true, studentId: ids[index] })
      })
    } catch (error) {
      console.error('학생 일괄 등록 실패:', error)
      const message =
        error instanceof Error && error.message ? error.message : '저장하지 못했습니다.'
      chunk.forEach((input) => {
        results.push({ rowNumber: input.rowNumber, ok: false, error: message })
      })
    }
    done += chunk.length
    onProgress?.(done, inputs.length)
  }

  return results
}
