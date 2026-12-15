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
  UserRoleValue,
} from '../models/User'
import {
  TeacherPosition as TeacherPositionEnum,
  UserRole,
} from '../models/User'
import { isAccountActive, isParent } from '../utils/permissions'

function mapUser(id: string, data: Record<string, unknown>): User {
  const createdAt = data.createdAt
  return {
    uid: id,
    ...data,
    createdAt:
      createdAt instanceof Timestamp
        ? createdAt.toDate()
        : new Date(createdAt as string),
  } as User
}

async function fetchUsersByRoles(roles: UserRoleValue[]): Promise<User[]> {
  if (!isFirebaseConfigured() || !db) {
    return []
  }

  const snapshot = await getDocs(
    query(collection(db, 'users'), where('role', 'in', roles)),
  )
  return snapshot.docs.map((item) => mapUser(item.id, item.data()))
}

/** 배정·선택 목록. 비활성 선생님은 빼되, 이전 role admin 문서는 포함한다. */
export async function getTeachers(): Promise<User[]> {
  try {
    const users = await fetchUsersByRoles([UserRole.TEACHER, 'admin'])
    return users.filter((user) => isAccountActive(user) && !isParent(user))
  } catch (error) {
    console.error('선생님 목록 가져오기 실패:', error)
    throw error
  }
}

/** 설정 사용자 관리. 선생님, 학부모, 비활성 계정을 함께 본다. */
export async function getManagedUsers(): Promise<User[]> {
  try {
    return await fetchUsersByRoles([UserRole.TEACHER, UserRole.PARENT, 'admin'])
  } catch (error) {
    console.error('사용자 목록 가져오기 실패:', error)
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

export async function updateUserAdminAccess(
  userId: string,
  isAdmin: boolean,
): Promise<void> {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }

  try {
    await updateDoc(doc(db, 'users', userId), {
      isAdmin,
      role: UserRole.TEACHER,
    })
  } catch (error) {
    console.error('관리자 권한 업데이트 실패:', error)
    throw error
  }
}

export async function updateUserActive(
  userId: string,
  isActive: boolean,
): Promise<void> {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }

  try {
    await updateDoc(doc(db, 'users', userId), { isActive })
  } catch (error) {
    console.error('계정 활성 상태 업데이트 실패:', error)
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

