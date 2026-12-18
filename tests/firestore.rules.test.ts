import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  addDoc,
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
} from 'firebase/firestore'

const projectId = process.env.GCLOUD_PROJECT || 'demo-awana'

function userDoc(partial: Record<string, unknown>) {
  return {
    email: 'user@example.com',
    displayName: '사용자',
    isActive: true,
    ...partial,
  }
}

async function seed(env: RulesTestEnvironment) {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(
      doc(db, 'users', 'teacher'),
      userDoc({
        uid: 'teacher',
        role: 'teacher',
        position: 'head_teacher',
        displayName: '담임',
      }),
    )
    await setDoc(
      doc(db, 'users', 'ops'),
      userDoc({
        uid: 'ops',
        role: 'teacher',
        position: 'operations_teacher',
        displayName: '운영',
      }),
    )
    await setDoc(
      doc(db, 'users', 'officer'),
      userDoc({
        uid: 'officer',
        role: 'teacher',
        position: 'assistant',
        officerPosition: 'pastor',
        displayName: '임원',
      }),
    )
    await setDoc(
      doc(db, 'users', 'parent'),
      userDoc({
        uid: 'parent',
        role: 'parent',
        email: '01012345678@parent.awana.local',
        displayName: '학부모',
        linkedStudentIds: [],
      }),
    )
    await setDoc(doc(db, 'students', 'student-1'), {
      name: '아이',
      club: 'Sparks',
      achievementMarks: { entrance: '2026-01-01' },
    })
    await setDoc(doc(db, 'news', 'news-1'), {
      title: '기존 소식',
      body: '본문',
      createdBy: 'teacher',
    })
    await setDoc(doc(db, 'parentLinks', 'link-1'), {
      parentUid: 'parent',
      status: 'pending',
      requestedChildName: '아이',
    })
  })
}

async function main() {
  const env = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
    },
  })

  try {
    await env.clearFirestore()
    await seed(env)

    const teacher = env.authenticatedContext('teacher').firestore()
    const ops = env.authenticatedContext('ops').firestore()
    const officer = env.authenticatedContext('officer').firestore()
    const parent = env.authenticatedContext('parent').firestore()

    await assertFails(
      setDoc(doc(teacher, 'news', 'news-new'), {
        title: '담임 소식',
        body: '본문',
        createdBy: 'teacher',
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'news', 'news-1'), { title: '고친 소식' }),
    )
    await assertSucceeds(
      setDoc(doc(ops, 'news', 'news-ops'), {
        title: '운영 소식',
        body: '본문',
        createdBy: 'ops',
      }),
    )

    await assertFails(
      setDoc(doc(teacher, 'students', 'student-new'), { name: '새 아이' }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'students', 'student-1'), { name: '바꾼 이름' }),
    )
    await assertSucceeds(
      updateDoc(doc(teacher, 'students', 'student-1'), {
        'achievementMarks.section_1': '2026-03-01',
      }),
    )
    const marked = await getDoc(doc(teacher, 'students', 'student-1'))
    const marks = marked.data()?.achievementMarks as Record<string, string>
    if (marks.section_1 !== '2026-03-01' || marks.entrance !== '2026-01-01') {
      throw new Error('통과일만 갱신되어야 합니다.')
    }
    await assertSucceeds(
      setDoc(doc(ops, 'students', 'student-ops'), { name: '운영이 추가' }),
    )
    await assertSucceeds(
      updateDoc(doc(officer, 'students', 'student-1'), { name: '임원이 수정' }),
    )

    await assertFails(
      updateDoc(doc(teacher, 'parentLinks', 'link-1'), {
        status: 'approved',
        studentId: 'student-1',
        reviewedBy: 'teacher',
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'users', 'parent'), {
        linkedStudentIds: ['student-1'],
        displayName: '아이 어머니',
      }),
    )
    await assertSucceeds(
      updateDoc(doc(ops, 'users', 'parent'), {
        linkedStudentIds: ['student-1'],
        displayName: '아이 어머니',
      }),
    )
    await assertSucceeds(
      updateDoc(doc(officer, 'parentLinks', 'link-1'), {
        status: 'approved',
        studentId: 'student-1',
        studentName: '아이',
        reviewedBy: 'officer',
      }),
    )

    await assertSucceeds(
      addDoc(collection(parent, 'parentLinks'), {
        parentUid: 'parent',
        status: 'pending',
        requestedChildName: '둘째',
        parentName: '학부모',
      }),
    )
    const ownLink = await getDoc(doc(parent, 'parentLinks', 'link-1'))
    if (ownLink.data()?.parentUid !== 'parent') {
      throw new Error('학부모는 자기 연결을 읽어야 합니다.')
    }
  } finally {
    await env.cleanup()
  }

  console.log('firestore rules ok')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
