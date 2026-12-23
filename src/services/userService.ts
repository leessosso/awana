import {
  collection,
  getDocs,
  query,
  where,
  Timestamp,
  doc,
  updateDoc,
  deleteField,
  writeBatch,
  type DocumentReference,
  type Firestore,
  type WriteBatch,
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
import { toLoginIndexKey } from '../utils/loginIdentity'
import { canDeleteUser, isAccountActive, isParent } from '../utils/permissions'

const WRITE_BATCH_LIMIT = 450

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

async function commitWrites(
  database: Firestore,
  writes: Array<(batch: WriteBatch) => void>,
) {
  for (let index = 0; index < writes.length; index += WRITE_BATCH_LIMIT) {
    const batch = writeBatch(database)
    for (const apply of writes.slice(index, index + WRITE_BATCH_LIMIT)) {
      apply(batch)
    }
    await batch.commit()
  }
}

function isSafeDocId(id: string): boolean {
  return id.length > 0 && id !== '.' && id !== '..' && !id.includes('/')
}

function loginIndexIds(account: User): string[] {
  const ids = new Set<string>()
  const add = (value?: string) => {
    const trimmed = value?.trim()
    if (!trimmed) return
    if (isSafeDocId(trimmed)) ids.add(trimmed)
    const key = toLoginIndexKey(trimmed)
    if (isSafeDocId(key)) ids.add(key)
  }
  add(account.loginId)
  add(account.phoneNumber)
  return [...ids]
}

/**
 * 비활성 계정의 Firestore 문서를 지운다.
 * 선생님이면 담당·임시 담당 학생을 미배정하고, 학부모면 parentLinks를 지운다.
 * 로그인 색인도 지운다. Firebase Auth 계정은 클라이언트에서 지우지 못한다.
 */
export async function deleteInactiveAccount(
  actor: User | null,
  account: User,
): Promise<void> {
  if (!isFirebaseConfigured() || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }
  if (!canDeleteUser(actor, account)) {
    throw new Error('비활성 계정만 관리자가 삭제할 수 있습니다.')
  }

  const database = db
  const writes: Array<(batch: WriteBatch) => void> = []

  if (isParent(account)) {
    const links = await getDocs(
      query(
        collection(database, 'parentLinks'),
        where('parentUid', '==', account.uid),
      ),
    )
    for (const item of links.docs) {
      const ref = item.ref
      writes.push((batch) => batch.delete(ref))
    }
  } else {
    const [assigned, temporary] = await Promise.all([
      getDocs(
        query(
          collection(database, 'students'),
          where('assignedTeacherId', '==', account.uid),
        ),
      ),
      getDocs(
        query(
          collection(database, 'students'),
          where('tempAssignedTeacherId', '==', account.uid),
        ),
      ),
    ])
    const studentUpdates = new Map<string, DocumentReference>()
    const assignedIds = new Set(assigned.docs.map((item) => item.id))
    const temporaryIds = new Set(temporary.docs.map((item) => item.id))
    for (const item of [...assigned.docs, ...temporary.docs]) {
      studentUpdates.set(item.id, item.ref)
    }
    for (const [id, ref] of studentUpdates) {
      const data: Record<string, ReturnType<typeof deleteField>> = {}
      if (assignedIds.has(id)) data.assignedTeacherId = deleteField()
      if (temporaryIds.has(id)) {
        data.tempAssignedTeacherId = deleteField()
        data.tempAssignedUntil = deleteField()
      }
      writes.push((batch) => batch.update(ref, data))
    }
  }

  for (const indexId of loginIndexIds(account)) {
    const ref = doc(database, 'loginIndex', indexId)
    writes.push((batch) => batch.delete(ref))
  }

  try {
    await commitWrites(database, writes)
    const userBatch = writeBatch(database)
    userBatch.delete(doc(database, 'users', account.uid, 'photo', 'profile'))
    userBatch.delete(doc(database, 'users', account.uid))
    await userBatch.commit()
  } catch (error) {
    console.error('계정 삭제 실패:', error)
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

