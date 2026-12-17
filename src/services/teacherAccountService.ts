import {
  createUserWithEmailAndPassword,
  getAuth,
  updateProfile,
} from 'firebase/auth'
import { initializeApp, getApps } from 'firebase/app'
import {
  collection,
  getDocs,
  limit,
  query,
  setDoc,
  where,
  doc,
} from 'firebase/firestore'
import { app, db, isFirebaseConfigured } from '../config/firebase'
import type {
  OfficerPosition,
  TeacherProgram,
  TeacherTeam,
  User,
} from '../models/User'
import { TeacherPosition, UserRole } from '../models/User'
import { canCreateTeacherAccount, isAdmin } from '../utils/permissions'
import { useAuthStore } from '../store/authStore'
import {
  normalizeLoginInput,
  toLoginEmail,
  toLoginIndexKey,
} from '../utils/loginIdentity'

interface CreateTeacherAccountRequest {
  displayName: string
  loginId: string
  password: string
  position?: TeacherPosition
  program?: TeacherProgram
  team?: TeacherTeam
  headTeacherId?: string
  officerPosition?: OfficerPosition
}

const SECONDARY_APP_NAME = 'teacher-account-manager'
const LOGIN_ID_PATTERN = /^[a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ._-]{2,30}$/i

export async function createTeacherAccount(
  payload: CreateTeacherAccountRequest,
): Promise<User> {
  if (!isFirebaseConfigured() || !app || !db) {
    throw new Error('Firebase가 설정되지 않았습니다.')
  }

  const actor = useAuthStore.getState().user
  if (!canCreateTeacherAccount(actor)) {
    throw new Error('선생님 계정은 관리자나 임원만 만들 수 있습니다.')
  }

  const loginId = normalizeLoginInput(payload.loginId)
  if (!LOGIN_ID_PATTERN.test(loginId)) {
    throw new Error('아이디는 한글/영문/숫자/._- 조합으로 2~30자여야 합니다.')
  }

  if (payload.password.trim().length < 6) {
    throw new Error('비밀번호는 6자 이상이어야 합니다.')
  }

  const duplicateQuery = query(
    collection(db, 'users'),
    where('loginId', '==', loginId),
    limit(1),
  )
  const duplicateSnapshot = await getDocs(duplicateQuery)
  if (!duplicateSnapshot.empty) {
    throw new Error('이미 사용 중인 아이디입니다.')
  }

  const secondaryApp =
    getApps().find((candidate) => candidate.name === SECONDARY_APP_NAME) ||
    initializeApp(app.options, SECONDARY_APP_NAME)
  const secondaryAuth = getAuth(secondaryApp)

  const email = toLoginEmail(loginId)
  let userCredential
  try {
    userCredential = await createUserWithEmailAndPassword(
      secondaryAuth,
      email,
      payload.password.trim(),
    )
  } catch (error) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: string }).code)
        : ''
    if (code === 'auth/email-already-in-use') {
      throw new Error(
        '이미 쓰인 아이디예요. 다른 아이디를 쓰거나 삭제된 계정이라면 관리자에게 기존 로그인 계정 정리를 요청하세요.',
      )
    }
    throw error
  }
  const firebaseUser = userCredential.user

  await updateProfile(firebaseUser, { displayName: payload.displayName.trim() })

  const normalizedHeadTeacherId =
    payload.position === TeacherPosition.ASSISTANT
      ? payload.headTeacherId
      : undefined
  const normalizedTeam =
    payload.position === TeacherPosition.OPERATIONS_TEACHER
      ? undefined
      : payload.team
  const normalizedProgram =
    payload.position === TeacherPosition.OPERATIONS_TEACHER
      ? undefined
      : payload.program

  const teacherData: User = {
    uid: firebaseUser.uid,
    email,
    loginId,
    displayName: payload.displayName.trim(),
    role: UserRole.TEACHER,
    position: payload.position,
    headTeacherId: normalizedHeadTeacherId,
    program: normalizedProgram,
    team: normalizedTeam,
    officerPosition: isAdmin(actor) ? payload.officerPosition : undefined,
    createdAt: new Date(),
  }

  const teacherDataForWrite = Object.fromEntries(
    Object.entries(teacherData).filter(([, value]) => value !== undefined),
  )

  await setDoc(doc(db, 'users', firebaseUser.uid), teacherDataForWrite)
  await setDoc(doc(db, 'loginIndex', toLoginIndexKey(loginId)), {
    email,
    loginId,
    uid: firebaseUser.uid,
    createdAt: new Date(),
  })

  return teacherData
}
