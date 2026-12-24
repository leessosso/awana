import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  deleteDoc,
  doc,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore'

const projectId = process.env.GCLOUD_PROJECT || 'demo-awana'
const lockCase = process.env.SATURDAY_LOCK_CASE || ''

const cases = {
  saturday_start: { today: '2026-12-26', saturday: true },
  saturday_end: { today: '2026-12-26', saturday: true },
  sunday_start: { today: '2026-12-27', saturday: false },
  friday_end: { today: '2026-12-25', saturday: false },
} as const

type LockCase = keyof typeof cases

function userDoc(partial: Record<string, unknown>) {
  return {
    email: 'user@example.com',
    displayName: '사용자',
    isActive: true,
    ...partial,
  }
}

function utcMidnight(dateKey: string) {
  return Timestamp.fromDate(new Date(`${dateKey}T00:00:00.000Z`))
}

async function seed(env: RulesTestEnvironment, today: string) {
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
      doc(db, 'users', 'admin'),
      userDoc({
        uid: 'admin',
        role: 'teacher',
        isAdmin: true,
        displayName: '관리자',
      }),
    )
    await setDoc(doc(db, 'students', 'student-1'), {
      name: '아이',
      club: 'Sparks',
      achievementMarks: {
        sparks_entrance_1: '2026-12-19',
        sparks_entrance_teacher_1: '김선생',
      },
    })
    await setDoc(doc(db, 'attendance', 'past-attendance'), {
      studentId: 'student-1',
      date: utcMidnight('2026-12-19'),
      status: 'present',
    })
    await setDoc(doc(db, 'handbookProgress', 'past-handbook'), {
      studentId: 'student-1',
      completedDate: utcMidnight('2026-12-19'),
    })
    await setDoc(doc(db, 'handbook-progress', 'past-handbook-legacy'), {
      studentId: 'student-1',
      completedDate: utcMidnight('2026-12-19'),
    })
    await setDoc(doc(db, 'sparksHandbookProgress', 'past-sparks'), {
      studentId: 'student-1',
      completedDate: utcMidnight('2026-12-19'),
    })
    await setDoc(doc(db, 'gameTimeSessions', 'past-game'), {
      date: utcMidnight('2026-12-19'),
      program: 'Sparks',
      gameScores: [],
    })
    await setDoc(doc(db, 'sparksGameTimeSessions', 'past-sparks-game'), {
      date: utcMidnight('2026-12-19'),
      program: 'Sparks',
    })
    await setDoc(doc(db, 'tntGameTimeSessions', 'past-tnt-game'), {
      date: utcMidnight('2026-12-19'),
      program: 'T&T',
    })
    await setDoc(doc(db, 'teamActivityScores', 'past-team'), {
      date: utcMidnight('2026-12-19'),
      program: 'Sparks',
    })
    await setDoc(doc(db, 'attendance', 'today-attendance'), {
      studentId: 'student-1',
      date: utcMidnight(today),
      status: 'absent',
    })
    await setDoc(doc(db, 'handbookProgress', 'today-handbook'), {
      studentId: 'student-1',
      completedDate: utcMidnight(today),
    })
    await setDoc(doc(db, 'sparksHandbookProgress', 'today-sparks'), {
      studentId: 'student-1',
      completedDate: utcMidnight(today),
    })
    await setDoc(doc(db, 'gameTimeSessions', 'today-game'), {
      date: utcMidnight(today),
      program: 'Sparks',
      gameScores: [],
    })
    await setDoc(doc(db, 'teamActivityScores', 'today-team'), {
      date: utcMidnight(today),
      program: 'Sparks',
    })
  })
}

async function main() {
  if (!(lockCase in cases)) {
    throw new Error(`SATURDAY_LOCK_CASE가 필요합니다: ${Object.keys(cases).join(', ')}`)
  }
  const current = cases[lockCase as LockCase]
  const env = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
    },
  })

  try {
    await env.clearFirestore()
    await seed(env, current.today)

    const teacher = env.authenticatedContext('teacher').firestore()
    const ops = env.authenticatedContext('ops').firestore()
    const officer = env.authenticatedContext('officer').firestore()
    const admin = env.authenticatedContext('admin').firestore()

    const todayStamp = utcMidnight(current.today)
    const pastStamp = utcMidnight('2026-12-19')
    const futureStamp = utcMidnight('2026-12-28')

    const teacherTodayWrite = current.saturday ? assertSucceeds : assertFails

    await teacherTodayWrite(
      setDoc(doc(teacher, 'attendance', 'teacher-today'), {
        studentId: 'student-1',
        date: todayStamp,
        status: 'present',
      }),
    )
    await assertFails(
      setDoc(doc(teacher, 'attendance', 'teacher-past'), {
        studentId: 'student-1',
        date: pastStamp,
        status: 'present',
      }),
    )
    await assertFails(
      setDoc(doc(teacher, 'attendance', 'teacher-future'), {
        studentId: 'student-1',
        date: futureStamp,
        status: 'present',
      }),
    )
    await assertFails(
      setDoc(doc(teacher, 'attendance', '2026-12-19_student-1'), {
        studentId: 'student-1',
        date: todayStamp,
        status: 'present',
      }),
    )
    await assertFails(
      setDoc(doc(teacher, 'attendance', 'teacher-no-date'), {
        studentId: 'student-1',
        status: 'present',
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'attendance', 'past-attendance'), {
        status: 'absent',
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'attendance', 'past-attendance'), {
        date: todayStamp,
        status: 'absent',
      }),
    )
    await teacherTodayWrite(
      updateDoc(doc(teacher, 'attendance', 'today-attendance'), {
        status: 'present',
      }),
    )
    await teacherTodayWrite(
      updateDoc(doc(teacher, 'handbookProgress', 'today-handbook'), {
        note: 'ok',
      }),
    )
    await teacherTodayWrite(
      updateDoc(doc(teacher, 'sparksHandbookProgress', 'today-sparks'), {
        note: 'ok',
      }),
    )
    await teacherTodayWrite(
      updateDoc(doc(teacher, 'gameTimeSessions', 'today-game'), {
        gameScores: [{ team: 'red', score: 1 }],
      }),
    )
    await teacherTodayWrite(
      updateDoc(doc(teacher, 'teamActivityScores', 'today-team'), {
        program: 'T&T',
      }),
    )

    await teacherTodayWrite(
      setDoc(doc(teacher, 'handbookProgress', 'teacher-today-handbook'), {
        studentId: 'student-1',
        completedDate: todayStamp,
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'handbookProgress', 'past-handbook'), {
        completedDate: todayStamp,
      }),
    )
    await teacherTodayWrite(
      setDoc(doc(teacher, 'handbook-progress', 'teacher-today-legacy'), {
        studentId: 'student-1',
        completedDate: todayStamp,
      }),
    )
    await teacherTodayWrite(
      setDoc(doc(teacher, 'sparksHandbookProgress', 'teacher-today-sparks'), {
        studentId: 'student-1',
        completedDate: todayStamp,
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'sparksHandbookProgress', 'past-sparks'), {
        completedDate: todayStamp,
      }),
    )

    await teacherTodayWrite(
      setDoc(doc(teacher, 'gameTimeSessions', 'teacher-today-game'), {
        date: todayStamp,
        program: 'Sparks',
        gameScores: [],
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'gameTimeSessions', 'past-game'), {
        gameScores: [{ team: 'red', score: 1 }],
      }),
    )
    await teacherTodayWrite(
      setDoc(doc(teacher, 'sparksGameTimeSessions', 'teacher-today-sparks-game'), {
        date: todayStamp,
        program: 'Sparks',
      }),
    )
    await teacherTodayWrite(
      setDoc(doc(teacher, 'tntGameTimeSessions', 'teacher-today-tnt-game'), {
        date: todayStamp,
        program: 'T&T',
      }),
    )
    await teacherTodayWrite(
      setDoc(doc(teacher, 'teamActivityScores', 'teacher-today-team'), {
        date: todayStamp,
        program: 'Sparks',
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'teamActivityScores', 'past-team'), {
        program: 'T&T',
      }),
    )
    await assertFails(deleteDoc(doc(teacher, 'teamActivityScores', 'past-team')))
    await assertSucceeds(deleteDoc(doc(admin, 'teamActivityScores', 'past-team')))

    await teacherTodayWrite(
      updateDoc(doc(teacher, 'students', 'student-1'), {
        'achievementMarks.sparks_entrance_2': current.today,
        achievementMarkPatchKey: 'sparks_entrance_2',
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'students', 'student-1'), {
        'achievementMarks.sparks_entrance_3': '2026-12-19',
        achievementMarkPatchKey: 'sparks_entrance_3',
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'students', 'student-1'), {
        'achievementMarks.sparks_entrance_1': current.today,
        achievementMarkPatchKey: 'sparks_entrance_1',
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'students', 'student-1'), {
        'achievementMarks.section_1': current.today,
        achievementMarkPatchKey: 'section_1',
      }),
    )
    await assertFails(
      updateDoc(doc(teacher, 'students', 'student-1'), {
        'achievementMarks.sparks_entrance_4': current.today,
      }),
    )

    await assertSucceeds(
      setDoc(doc(ops, 'attendance', 'ops-past'), {
        studentId: 'student-1',
        date: pastStamp,
        status: 'present',
      }),
    )
    await assertSucceeds(
      setDoc(doc(ops, 'attendance', 'ops-future'), {
        studentId: 'student-1',
        date: futureStamp,
        status: 'present',
      }),
    )
    await assertSucceeds(
      updateDoc(doc(ops, 'attendance', 'past-attendance'), {
        status: 'absent',
      }),
    )
    await assertSucceeds(
      setDoc(doc(officer, 'gameTimeSessions', 'officer-past-game'), {
        date: pastStamp,
        program: 'T&T',
        gameScores: [],
      }),
    )
    await assertSucceeds(
      updateDoc(doc(officer, 'students', 'student-1'), {
        'achievementMarks.sparks_entrance_1': '2026-12-20',
      }),
    )
    await assertSucceeds(
      setDoc(doc(admin, 'teamActivityScores', 'admin-past-team'), {
        date: pastStamp,
        program: 'Sparks',
      }),
    )
    await assertSucceeds(
      setDoc(doc(admin, 'sparksHandbookProgress', 'admin-future-sparks'), {
        studentId: 'student-1',
        completedDate: futureStamp,
      }),
    )

    console.log(`saturday lock rules ok: ${lockCase}`)
  } finally {
    await env.cleanup()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
