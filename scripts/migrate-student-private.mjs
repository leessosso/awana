/**
 * 학생 문서에 남은 주소, 특이사항, 심방 메모를 선생님 전용 위치로 옮긴다.
 * 주소와 특이사항은 students/{id}/private/profile 로 복사한다.
 * 심방 메모는 students/{id}/visitRecords/legacy 기록 하나로 옮긴다.
 * 이전 메모는 대상이 "기존 메모"이고 legacy: true 다.
 * 이미 legacy 기록이 있으면 다시 만들지 않는다.
 *
 * 운영 데이터베이스에는 이 스크립트를 여기서 실행하지 않는다.
 * 서비스 계정으로 직접 실행한다.
 *
 *   FIREBASE_SERVICE_ACCOUNT=/absolute/path/serviceAccount.json node scripts/migrate-student-private.mjs
 *   FIREBASE_SERVICE_ACCOUNT=/absolute/path/serviceAccount.json node scripts/migrate-student-private.mjs --apply
 *
 * --apply 가 없으면 옮길 문서만 출력한다.
 * GOOGLE_APPLICATION_CREDENTIALS 에 같은 JSON 경로를 넣어도 된다.
 */
import fs from 'node:fs'
import admin from 'firebase-admin'

const BATCH_LIMIT = 400

function serviceAccountPath() {
  return (
    process.env.FIREBASE_SERVICE_ACCOUNT ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    ''
  )
}

function initializeFirestore() {
  const path = serviceAccountPath()
  if (!path) {
    console.error(
      'FIREBASE_SERVICE_ACCOUNT 또는 GOOGLE_APPLICATION_CREDENTIALS에 서비스 계정 JSON 경로를 넣어 주세요.',
    )
    process.exit(1)
  }
  if (!fs.existsSync(path)) {
    console.error(`서비스 계정 파일을 찾지 못했습니다: ${path}`)
    process.exit(1)
  }

  const serviceAccount = JSON.parse(fs.readFileSync(path, 'utf8'))
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  })
  return admin.firestore()
}

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function legacyDate(data) {
  const createdAt = data.createdAt?.toDate?.()
  if (!(createdAt instanceof Date) || Number.isNaN(createdAt.getTime())) {
    return '2000-01-01'
  }
  const koreanTime = new Date(createdAt.getTime() + 9 * 60 * 60 * 1000)
  return koreanTime.toISOString().slice(0, 10)
}

async function main() {
  const apply = process.argv.includes('--apply')
  const db = initializeFirestore()
  const snapshot = await db.collection('students').get()
  const FieldValue = admin.firestore.FieldValue

  console.log(`\n[학생 비공개 정보] ${snapshot.size}명 (${apply ? 'APPLY' : 'DRY RUN'})`)

  let moved = 0
  let batch = db.batch()
  let writes = 0

  async function flush() {
    if (!apply || writes === 0) {
      writes = 0
      batch = db.batch()
      return
    }
    await batch.commit()
    writes = 0
    batch = db.batch()
  }

  for (const studentDoc of snapshot.docs) {
    const data = studentDoc.data()
    const address = text(data.address)
    const specialNote = text(data.specialNote)
    const visitNote = text(data.visitNote)
    if (!address && !specialNote && !visitNote) continue

    const profileRef = studentDoc.ref.collection('private').doc('profile')
    const legacyRef = studentDoc.ref.collection('visitRecords').doc('legacy')
    const [profileSnap, legacySnap] = await Promise.all([profileRef.get(), legacyRef.get()])

    const profilePatch = {}
    if (address) profilePatch.address = address
    if (specialNote) profilePatch.specialNote = specialNote
    const needsProfile = Object.keys(profilePatch).length > 0
    const needsLegacy = Boolean(visitNote) && !legacySnap.exists

    console.log(
      `- ${studentDoc.id} ${data.name || ''} address=${address ? 'yes' : 'no'} specialNote=${specialNote ? 'yes' : 'no'} visitNote=${visitNote ? 'yes' : 'no'} profile=${profileSnap.exists ? 'exists' : 'new'} legacy=${legacySnap.exists ? 'exists' : needsLegacy ? 'create' : 'skip'}`,
    )
    moved += 1

    if (needsProfile) {
      batch.set(
        profileRef,
        {
          ...profilePatch,
          updatedAt: FieldValue.serverTimestamp(),
          updatedBy: 'migration',
        },
        { merge: true },
      )
      writes += 1
    }
    if (needsLegacy) {
      const createdAt = data.createdAt || FieldValue.serverTimestamp()
      batch.set(legacyRef, {
        target: '기존 메모',
        date: legacyDate(data),
        content: visitNote,
        authorUid: typeof data.createdBy === 'string' && data.createdBy ? data.createdBy : 'legacy',
        authorName: '기존 심방 메모',
        legacy: true,
        createdAt,
        updatedAt: createdAt,
      })
      writes += 1
    }

    const removal = {}
    if ('address' in data) removal.address = FieldValue.delete()
    if ('specialNote' in data) removal.specialNote = FieldValue.delete()
    if ('visitNote' in data) removal.visitNote = FieldValue.delete()
    batch.update(studentDoc.ref, removal)
    writes += 1

    if (writes >= BATCH_LIMIT) await flush()
  }

  await flush()
  if (moved === 0) {
    console.log('옮길 주소, 특이사항, 심방 메모가 없습니다.')
    return
  }
  if (apply) {
    console.log(`${moved}명 학생 문서에서 민감 정보를 옮겼습니다.`)
  } else {
    console.log(`DRY RUN이라 ${moved}명을 저장하지 않았습니다. 반영하려면 --apply 를 붙이세요.`)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
