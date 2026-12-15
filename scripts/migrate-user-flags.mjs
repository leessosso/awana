/**
 * role이 'admin'인 사용자 문서에 관리자 권한을 분리해 심는다.
 * isAdmin: true, role: 'teacher' 로 바꾸고 직책(position)은 그대로 둔다.
 *
 * 이 스크립트는 저장소에서 실행하지 않는다. 서비스 계정으로 직접 실행한다.
 *
 *   FIREBASE_SERVICE_ACCOUNT=/absolute/path/serviceAccount.json node scripts/migrate-user-flags.mjs
 *   FIREBASE_SERVICE_ACCOUNT=/absolute/path/serviceAccount.json node scripts/migrate-user-flags.mjs --apply
 *
 * --apply 가 없으면 바꿀 문서만 출력한다.
 * GOOGLE_APPLICATION_CREDENTIALS 에 같은 JSON 경로를 넣어도 된다.
 */
import fs from 'node:fs'
import admin from 'firebase-admin'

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

async function main() {
  const apply = process.argv.includes('--apply')
  const db = initializeFirestore()
  const snapshot = await db.collection('users').where('role', '==', 'admin').get()

  console.log(
    `\n[사용자 권한] role admin ${snapshot.size}건 (${apply ? 'APPLY' : 'DRY RUN'})`,
  )

  if (snapshot.empty) {
    console.log('바꿀 문서가 없습니다.')
    return
  }

  const batch = db.batch()
  for (const doc of snapshot.docs) {
    const data = doc.data()
    console.log(
      `- ${doc.id} ${data.displayName || data.email || ''} position=${data.position || '(없음)'}`,
    )
    if (apply) {
      batch.update(doc.ref, {
        isAdmin: true,
        role: 'teacher',
      })
    }
  }

  if (apply) {
    await batch.commit()
    console.log('반영했습니다. 규칙 배포 전이라면 앱과 규칙이 이전 role admin도 읽습니다.')
  } else {
    console.log('DRY RUN이라 저장하지 않았습니다. 반영하려면 --apply 를 붙이세요.')
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
