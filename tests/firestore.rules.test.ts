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
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteField,
  Timestamp,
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
      address: '서울시 강서구',
      specialNote: '알레르기',
      visitNote: '지난 심방',
    })
    await setDoc(doc(db, 'students', 'student-2'), {
      name: '다른아이',
      club: 'T&T',
    })
    await setDoc(
      doc(db, 'users', 'assistant'),
      userDoc({
        uid: 'assistant',
        role: 'teacher',
        position: 'assistant',
        displayName: '보조',
      }),
    )
    await setDoc(
      doc(db, 'users', 'inactive'),
      userDoc({
        uid: 'inactive',
        role: 'teacher',
        position: 'head_teacher',
        displayName: '비활성',
        isActive: false,
      }),
    )
    await setDoc(doc(db, 'news', 'news-1'), {
      title: '기존 소식',
      body: '본문',
      createdBy: 'teacher',
    })
    await setDoc(doc(db, 'semesters', 'semester-1'), {
      name: '2026 상반기',
      startDate: '2026-03-01',
      endDate: '2026-07-31',
      isActive: true,
      createdBy: 'ops',
      createdAt: Timestamp.fromDate(new Date('2026-03-01T00:00:00.000Z')),
    })
    await setDoc(doc(db, 'teacherAttendance', '2026-03-08_teacher'), {
      teacherId: 'teacher',
      teacherName: '담임',
      date: '2026-03-08',
      status: 'present',
      checkedBy: 'ops',
      createdAt: Timestamp.fromDate(new Date('2026-03-08T00:00:00.000Z')),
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
    const assistant = env.authenticatedContext('assistant').firestore()
    const ops = env.authenticatedContext('ops').firestore()
    const officer = env.authenticatedContext('officer').firestore()
    const parent = env.authenticatedContext('parent').firestore()
    const inactive = env.authenticatedContext('inactive').firestore()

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
    await assertFails(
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
    await assertFails(
      updateDoc(doc(teacher, 'students', 'student-1'), {
        'achievementMarks.sparks_entrance_1': '2026-03-01',
        achievementMarkPatchKey: 'sparks_entrance_1',
      }),
    )
    await assertSucceeds(
      updateDoc(doc(officer, 'students', 'student-1'), {
        'achievementMarks.sparks_entrance_1': '2026-03-01',
      }),
    )
    const marked = await getDoc(doc(officer, 'students', 'student-1'))
    const marks = marked.data()?.achievementMarks as Record<string, string>
    if (marks.sparks_entrance_1 !== '2026-03-01' || marks.entrance !== '2026-01-01') {
      throw new Error('통과일만 갱신되어야 합니다.')
    }
    await assertFails(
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
    await assertFails(
      updateDoc(doc(ops, 'users', 'parent'), {
        linkedStudentIds: ['student-1'],
        displayName: '아이 어머니',
      }),
    )
    await assertSucceeds(
      updateDoc(doc(officer, 'users', 'parent'), {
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

    const child = await getDoc(doc(parent, 'students', 'student-1'))
    if (!child.exists() || child.data()?.club !== 'Sparks') {
      throw new Error('학부모는 연결된 자녀 문서를 읽어야 합니다.')
    }
    await assertFails(getDoc(doc(parent, 'students', 'student-1', 'private', 'profile')))
    await assertFails(getDocs(collection(parent, 'students', 'student-1', 'visitRecords')))
    await assertFails(
      setDoc(doc(parent, 'students', 'student-1', 'visitRecords', 'parent-note'), {
        target: '학생',
        date: '2026-12-18',
        content: '학부모 기록',
        authorUid: 'parent',
        authorName: '학부모',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      }),
    )

    await assertFails(getDoc(doc(inactive, 'students', 'student-1')))
    await assertFails(getDoc(doc(inactive, 'students', 'student-1', 'private', 'profile')))
    await assertFails(getDocs(collection(inactive, 'students', 'student-1', 'visitRecords')))

    await assertSucceeds(getDoc(doc(teacher, 'students', 'student-1', 'private', 'profile')))
    await assertFails(
      setDoc(doc(teacher, 'students', 'student-1', 'private', 'profile'), {
        address: '담임이 적은 주소',
        updatedAt: Timestamp.now(),
        updatedBy: 'teacher',
      }),
    )
    await assertFails(
      setDoc(doc(ops, 'students', 'student-1', 'private', 'profile'), {
        address: '등촌로 1',
        specialNote: '알레르기',
        updatedAt: Timestamp.now(),
        updatedBy: 'ops',
      }),
    )
    await assertFails(
      updateDoc(doc(ops, 'students', 'student-1'), { address: '다른 주소' }),
    )
    await assertFails(
      setDoc(doc(ops, 'students', 'student-secret'), {
        name: '비밀',
        address: '서울',
      }),
    )

    const teacherRecord = {
      target: '학생',
      date: '2026-12-18',
      content: '오늘 심방',
      authorUid: 'teacher',
      authorName: '담임',
      createdAt: Timestamp.fromDate(new Date('2026-12-18T01:00:00.000Z')),
      updatedAt: Timestamp.fromDate(new Date('2026-12-18T01:00:00.000Z')),
    }
    await assertSucceeds(
      setDoc(doc(teacher, 'students', 'student-1', 'visitRecords', 'teacher-note'), teacherRecord),
    )
    await assertSucceeds(getDocs(collection(assistant, 'students', 'student-1', 'visitRecords')))
    await assertFails(
      updateDoc(doc(assistant, 'students', 'student-1', 'visitRecords', 'teacher-note'), {
        content: '보조가 고침',
        updatedAt: Timestamp.now(),
      }),
    )
    await assertFails(
      deleteDoc(doc(assistant, 'students', 'student-1', 'visitRecords', 'teacher-note')),
    )
    await assertSucceeds(
      updateDoc(doc(teacher, 'students', 'student-1', 'visitRecords', 'teacher-note'), {
        content: '담임이 고침',
        updatedAt: Timestamp.now(),
      }),
    )
    await assertFails(
      updateDoc(doc(ops, 'students', 'student-1', 'visitRecords', 'teacher-note'), {
        target: '가족',
        content: '운영이 고침',
        updatedAt: Timestamp.now(),
      }),
    )
    await assertSucceeds(
      deleteDoc(doc(officer, 'students', 'student-1', 'visitRecords', 'teacher-note')),
    )
    await assertFails(
      setDoc(doc(teacher, 'students', 'student-1', 'visitRecords', 'fake-author'), {
        ...teacherRecord,
        authorUid: 'assistant',
      }),
    )
    await assertSucceeds(
      updateDoc(doc(officer, 'students', 'student-1'), {
        address: deleteField(),
        specialNote: deleteField(),
        visitNote: deleteField(),
      }),
    )

    const semesterPayload = {
      name: '2026 하반기',
      startDate: '2026-08-01',
      endDate: '2026-12-31',
      isActive: true,
      createdBy: 'ops',
      createdAt: Timestamp.now(),
    }
    await assertSucceeds(getDoc(doc(teacher, 'semesters', 'semester-1')))
    await assertSucceeds(getDocs(collection(parent, 'semesters')))
    await assertFails(
      setDoc(doc(teacher, 'semesters', 'semester-teacher'), {
        ...semesterPayload,
        createdBy: 'teacher',
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'semesters', 'semester-1'), { name: '담임이 고침' }),
    )
    await assertFails(deleteDoc(doc(assistant, 'semesters', 'semester-1')))
    await assertFails(
      setDoc(doc(parent, 'semesters', 'semester-parent'), {
        ...semesterPayload,
        createdBy: 'parent',
      }),
    )
    await assertFails(
      setDoc(doc(ops, 'semesters', 'semester-ops'), semesterPayload),
    )
    await assertSucceeds(
      updateDoc(doc(officer, 'semesters', 'semester-1'), {
        name: '2026 상반기 수정',
        updatedAt: Timestamp.now(),
      }),
    )
    await assertFails(
      setDoc(doc(ops, 'semesters', 'semester-bad'), {
        ...semesterPayload,
        startDate: '2026-12-31',
        endDate: '2026-08-01',
      }),
    )

    await assertSucceeds(getDoc(doc(teacher, 'teacherAttendance', '2026-03-08_teacher')))
    await assertSucceeds(getDocs(collection(assistant, 'teacherAttendance')))
    await assertFails(getDoc(doc(parent, 'teacherAttendance', '2026-03-08_teacher')))
    await assertFails(getDocs(collection(parent, 'teacherAttendance')))
    await assertFails(
      setDoc(doc(teacher, 'teacherAttendance', '2026-03-15_teacher'), {
        teacherId: 'teacher',
        teacherName: '담임',
        date: '2026-03-15',
        status: 'present',
        checkedBy: 'teacher',
        createdAt: Timestamp.now(),
      }),
    )
    await assertFails(
      setDoc(doc(parent, 'teacherAttendance', '2026-03-15_teacher'), {
        teacherId: 'teacher',
        teacherName: '담임',
        date: '2026-03-15',
        status: 'present',
        checkedBy: 'parent',
        createdAt: Timestamp.now(),
      }),
    )
    await assertFails(
      setDoc(doc(ops, 'teacherAttendance', '2026-03-15_teacher'), {
        teacherId: 'teacher',
        teacherName: '담임',
        date: '2026-03-15',
        status: 'present',
        checkedBy: 'ops',
        createdAt: Timestamp.now(),
      }),
    )
    await assertFails(
      setDoc(doc(ops, 'teacherAttendance', '2026-03-22_teacher'), {
        teacherId: 'teacher',
        teacherName: '담임',
        date: '2026-03-22',
        status: 'late',
        checkedBy: 'ops',
        createdAt: Timestamp.now(),
      }),
    )
    await assertFails(
      setDoc(doc(ops, 'teacherAttendance', '2026-03-22_teacher'), {
        teacherId: 'teacher',
        teacherName: '담임',
        date: '2026-03-22',
        status: 'absent',
        checkedBy: 'ops',
        createdAt: Timestamp.now(),
      }),
    )
    await assertSucceeds(
      updateDoc(doc(officer, 'teacherAttendance', '2026-03-08_teacher'), {
        status: 'absent',
        checkedBy: 'officer',
        updatedAt: Timestamp.now(),
      }),
    )
    await assertFails(
      deleteDoc(doc(teacher, 'teacherAttendance', '2026-03-08_teacher')),
    )
    await assertFails(
      deleteDoc(doc(ops, 'teacherAttendance', '2026-03-15_teacher')),
    )

    const jpegDataUrl =
      'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='
    const photoPayload = (updatedBy: string) => ({
      dataUrl: jpegDataUrl,
      mimeType: 'image/jpeg',
      byteSize: 120,
      width: 1,
      height: 1,
      updatedAt: Timestamp.now(),
      updatedBy,
    })

    await assertFails(
      setDoc(doc(teacher, 'students', 'student-1', 'photo', 'profile'), photoPayload('teacher')),
    )
    await assertFails(
      setDoc(doc(parent, 'students', 'student-1', 'photo', 'profile'), photoPayload('parent')),
    )
    await assertFails(
      setDoc(doc(ops, 'students', 'student-1', 'photo', 'profile'), photoPayload('ops')),
    )
    await assertSucceeds(
      setDoc(doc(officer, 'students', 'student-1', 'photo', 'profile'), photoPayload('officer')),
    )
    await assertSucceeds(getDoc(doc(teacher, 'students', 'student-1', 'photo', 'profile')))
    await assertSucceeds(getDoc(doc(assistant, 'students', 'student-1', 'photo', 'profile')))
    await assertSucceeds(getDoc(doc(parent, 'students', 'student-1', 'photo', 'profile')))
    await assertFails(
      setDoc(doc(ops, 'students', 'student-2', 'photo', 'profile'), photoPayload('ops')),
    )
    await assertFails(getDoc(doc(parent, 'students', 'student-2', 'photo', 'profile')))
    await assertFails(
      setDoc(doc(ops, 'students', 'student-1', 'photo', 'profile'), {
        ...photoPayload('ops'),
        dataUrl: 'data:image/png;base64,aaaa',
        mimeType: 'image/png',
      }),
    )
    await assertFails(
      setDoc(doc(officer, 'students', 'student-1', 'photo', 'profile'), {
        ...photoPayload('officer'),
        dataUrl: `data:image/jpeg;base64,${'A'.repeat(120000)}`,
        byteSize: 90000,
      }),
    )
    await assertSucceeds(
      setDoc(doc(officer, 'students', 'student-2', 'photo', 'profile'), photoPayload('officer')),
    )
    await assertSucceeds(
      setDoc(doc(officer, 'users', 'teacher', 'photo', 'profile'), photoPayload('officer')),
    )
    await assertSucceeds(getDoc(doc(teacher, 'users', 'ops', 'photo', 'profile')))
    await assertFails(getDoc(doc(parent, 'users', 'teacher', 'photo', 'profile')))
    await assertFails(
      setDoc(doc(teacher, 'users', 'ops', 'photo', 'profile'), photoPayload('teacher')),
    )
    await assertFails(
      setDoc(doc(ops, 'users', 'parent', 'photo', 'profile'), photoPayload('ops')),
    )
    await assertFails(
      deleteDoc(doc(ops, 'students', 'student-1', 'photo', 'profile')),
    )
    await assertFails(
      deleteDoc(doc(teacher, 'users', 'teacher', 'photo', 'profile')),
    )
  } finally {
    await env.cleanup()
  }

  console.log('firestore rules ok')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
