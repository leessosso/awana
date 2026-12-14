import {
  collection,
  getDocs,
  query,
  where,
  Timestamp,
  doc,
  updateDoc,
  deleteField,
} from 'firebase/firestore'
import { db, isFirebaseConfigured } from '../config/firebase'
import type {
  User,
  Theme,
  TeacherPosition,
  TeacherProgram,
  TeacherTeam,
  OfficerPosition,
} from '../models/User'
import {
  TeacherPosition as TeacherPositionEnum,
  UserRole,
} from '../models/User'

export async function getTeachers(): Promise<User[]> {
    if (!isFirebaseConfigured() || !db) {
      return []
    }

    try {
      const teacherQuery = query(
        collection(db, 'users'),
        where('role', '==', UserRole.TEACHER),
      )
      const adminQuery = query(
        collection(db, 'users'),
        where('role', '==', UserRole.ADMIN),
      )

      const [teacherSnapshot, adminSnapshot] = await Promise.all([
        getDocs(teacherQuery),
        getDocs(adminQuery),
      ])
      const queryDocs = [...teacherSnapshot.docs, ...adminSnapshot.docs]
      const uniqueDocs = Array.from(
        new Map(queryDocs.map((item) => [item.id, item])).values(),
      )

      return uniqueDocs.map((doc) => {
        const data = doc.data()
        return {
          uid: doc.id,
          ...data,
          createdAt:
            data.createdAt instanceof Timestamp
              ? data.createdAt.toDate()
              : new Date(data.createdAt),
        } as User
      })
    } catch (error) {
      console.error('선생님 목록 가져오기 실패:', error)
      throw error
    }
  }

export async function updateUserTheme(
    userId: string,
    theme?: Theme,
  ): Promise<void> {
    if (!isFirebaseConfigured() || !db) {
      throw new Error('Firebase가 설정되지 않았습니다.')
    }

    try {
      const userRef = doc(db, 'users', userId)
      const updates: Partial<Pick<User, 'theme'>> = {}

      if (theme !== undefined) {
        updates.theme = theme
      }

      await updateDoc(userRef, updates)
    } catch (error) {
      console.error('사용자 테마 설정 업데이트 실패:', error)
      throw error
    }
  }

export async function updateTeacherAssignment(
    teacherId: string,
    payload: {
      position: TeacherPosition
      program?: TeacherProgram
      team?: TeacherTeam
      headTeacherId?: string
    },
  ): Promise<void> {
    if (!isFirebaseConfigured() || !db) {
      throw new Error('Firebase가 설정되지 않았습니다.')
    }

    try {
      const userRef = doc(db, 'users', teacherId)
      await updateDoc(userRef, {
        position: payload.position,
        program:
          payload.position === TeacherPositionEnum.OPERATIONS_TEACHER
            ? deleteField()
            : payload.program || deleteField(),
        team:
          payload.position === TeacherPositionEnum.OPERATIONS_TEACHER
            ? deleteField()
            : payload.team || deleteField(),
        headTeacherId:
          payload.position === TeacherPositionEnum.ASSISTANT
            ? payload.headTeacherId || deleteField()
            : deleteField(),
      })
    } catch (error) {
      console.error('선생님 소속 정보 업데이트 실패:', error)
      throw error
    }
  }

export async function updateOfficerPosition(
  userId: string,
  officerPosition: OfficerPosition | null,
): Promise<void> {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }

  try {
    await updateDoc(doc(db, 'users', userId), {
      officerPosition: officerPosition ?? deleteField(),
    })
  } catch (error) {
    console.error('임원 직책 업데이트 실패:', error)
    throw error
  }
}

