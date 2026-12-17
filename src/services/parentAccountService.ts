import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import { initializeApp, getApps } from 'firebase/app'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  setDoc,
  Timestamp,
} from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import { app, db, isFirebaseConfigured } from '../config/firebase'
import type { ParentGuardian, User } from '../models/User'
import { UserRole } from '../models/User'
import { suggestStudentMatches } from './parentLinkService'
import {
  formatParentDisplayName,
  isParentPhone,
  normalizeParentPhone,
  toParentLoginEmail,
} from '../utils/parentIdentity'
import { toLoginIndexKey } from '../utils/loginIdentity'

const SECONDARY_APP_NAME = 'parent-signup'

export interface ParentSignUpInput {
  guardianName: string
  parentGuardian: ParentGuardian
  phone: string
  password: string
  childName: string
}

function authErrorMessage(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: string }).code)
      : ''
  if (code === 'auth/email-already-in-use') {
    return '이미 쓰인 전화번호예요. 다른 번호를 쓰거나 삭제된 계정이라면 관리자에게 기존 로그인 계정 정리를 요청하세요.'
  }
  if (code === 'auth/weak-password') {
    return '비밀번호는 6자 이상이어야 합니다.'
  }
  if (code === 'auth/invalid-email') {
    return '휴대폰 번호를 다시 확인해주세요.'
  }
  if (error instanceof Error && error.message) return error.message
  return '가입에 실패했습니다.'
}

async function lookupSuggestedStudentIds(
  database: Firestore,
  childName: string,
): Promise<string[]> {
  try {
    const snapshot = await getDocs(collection(database, 'students'))
    const students = snapshot.docs.map((item) => ({
      id: item.id,
      name: String(item.data().name || ''),
    }))
    return suggestStudentMatches(students, childName)
      .slice(0, 8)
      .map((student) => student.id)
  } catch {
    // 규칙을 배포한 뒤에는 학부모가 학생 목록을 읽지 못한다. 승인 화면에서 다시 맞춘다.
    return []
  }
}

export async function signUpParent(input: ParentSignUpInput): Promise<string> {
  if (!isFirebaseConfigured() || !app || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }

  const guardianName = input.guardianName.trim().normalize('NFC')
  const childName = input.childName.trim().normalize('NFC')
  if (guardianName.length < 2) {
    throw new Error('학부모 이름을 두 글자 이상 입력해주세요.')
  }
  if (childName.length < 2) {
    throw new Error('자녀 이름을 두 글자 이상 입력해주세요.')
  }
  if (!isParentPhone(input.phone)) {
    throw new Error('휴대폰 번호는 010으로 시작하는 10~11자리여야 합니다.')
  }
  if (input.password.trim().length < 6) {
    throw new Error('비밀번호는 6자 이상이어야 합니다.')
  }

  const phone = normalizeParentPhone(input.phone)
  const email = toParentLoginEmail(phone)

  const [parentIndex, teacherIndex] = await Promise.all([
    getDoc(doc(db, 'loginIndex', phone)),
    getDoc(doc(db, 'loginIndex', toLoginIndexKey(phone))),
  ])
  if (parentIndex.exists() || teacherIndex.exists()) {
    const indexedUid = String(
      parentIndex.data()?.uid || teacherIndex.data()?.uid || '',
    )
    if (indexedUid) {
      const existingUser = await getDoc(doc(db, 'users', indexedUid))
      if (!existingUser.exists()) {
        throw new Error(
          '이미 쓰인 전화번호예요. 다른 번호를 쓰거나 삭제된 계정이라면 관리자에게 기존 로그인 계정 정리를 요청하세요.',
        )
      }
    }
    throw new Error('이미 가입된 휴대폰 번호입니다.')
  }

  const secondaryApp =
    getApps().find((candidate) => candidate.name === SECONDARY_APP_NAME) ||
    initializeApp(app.options, SECONDARY_APP_NAME)
  const secondaryAuth = getAuth(secondaryApp)
  const secondaryDb = getFirestore(secondaryApp)

  let createdUid = ''
  try {
    const credential = await createUserWithEmailAndPassword(
      secondaryAuth,
      email,
      input.password.trim(),
    )
    createdUid = credential.user.uid
    const displayName = formatParentDisplayName([childName], input.parentGuardian)
    const userData: User = {
      uid: createdUid,
      email,
      loginId: phone,
      displayName,
      role: UserRole.PARENT,
      createdAt: new Date(),
      phoneNumber: phone,
      guardianName,
      parentGuardian: input.parentGuardian,
    }

    await setDoc(doc(secondaryDb, 'users', createdUid), {
      ...userData,
      createdAt: Timestamp.now(),
    })

    const suggestedStudentIds = await lookupSuggestedStudentIds(
      secondaryDb,
      childName,
    )
    await setDoc(doc(collection(secondaryDb, 'parentLinks')), {
      parentUid: createdUid,
      parentName: guardianName,
      parentGuardian: input.parentGuardian,
      phoneNumber: phone,
      requestedChildName: childName,
      suggestedStudentIds,
      status: 'pending',
      createdAt: Timestamp.now(),
    })
  } catch (error) {
    if (createdUid) {
      try {
        await deleteDoc(doc(secondaryDb, 'users', createdUid))
      } catch {
        // 학부모는 자기 문서를 지우지 못한다. 인증 계정만 되돌린다.
      }
    }
    if (secondaryAuth.currentUser) {
      try {
        await deleteUser(secondaryAuth.currentUser)
      } catch {
        // 계정 정리는 실패해도 가입 오류를 그대로 보여 준다.
      }
    }
    throw new Error(authErrorMessage(error))
  }

  try {
    await setDoc(doc(secondaryDb, 'loginIndex', phone), {
      email,
      loginId: phone,
      uid: createdUid,
      createdAt: Timestamp.now(),
    })
  } catch {
    // 번호만으로도 로그인 이메일을 만들 수 있어 색인 실패는 가입을 막지 않는다.
  }

  try {
    await firebaseSignOut(secondaryAuth)
  } catch {
    // 가입 문서는 이미 저장됐다. 이어서 기본 앱으로 로그인한다.
  }
  return phone
}
