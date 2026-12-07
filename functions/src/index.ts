import * as functions from 'firebase-functions'
import * as admin from 'firebase-admin'

// Firebase Admin SDK 초기화
admin.initializeApp()

// Firestore 인스턴스
const db = admin.firestore()

/**
 * 매일 오전 2시에 실행되는 임시 배정 만료 데이터 정리 함수
 * 한국 시간(KST) 기준으로 매일 새벽 2시에 실행됨
 */
export const cleanupExpiredTempAssignments = functions
  .region('asia-northeast3') // 서울 리전
  .pubsub
  .schedule('0 17 * * *') // UTC 기준 17:00 = KST 02:00 (매일 새벽 2시)
  .timeZone('Asia/Seoul')
  .onRun(async (context) => {
    const now = new Date()
    console.log(`임시 배정 만료 데이터 정리 시작: ${now.toISOString()}`)

    try {
      let totalProcessed = 0
      let totalCleaned = 0

      const studentsSnapshot = await db.collection('students').get()
      let batch = db.batch()
      let batchSize = 0

      for (const studentDoc of studentsSnapshot.docs) {
        const studentData = studentDoc.data()
        totalProcessed++

        const tempAssignedTeacherId = studentData.tempAssignedTeacherId
        const tempAssignedUntil = studentData.tempAssignedUntil

        if (tempAssignedTeacherId && tempAssignedUntil) {
          const tempUntilDate = tempAssignedUntil.toDate
            ? tempAssignedUntil.toDate()
            : new Date(tempAssignedUntil)

          if (tempUntilDate < now) {
            batch.update(studentDoc.ref, {
              tempAssignedTeacherId: admin.firestore.FieldValue.delete(),
              tempAssignedUntil: admin.firestore.FieldValue.delete(),
            })
            batchSize++
            console.log(
              `학생 ${studentData.name} (${studentDoc.id})의 만료된 임시 배정 정리`,
            )

            if (batchSize >= 500) {
              await batch.commit()
              totalCleaned += batchSize
              batch = db.batch()
              batchSize = 0
            }
          }
        }
      }

      if (batchSize > 0) {
        await batch.commit()
        totalCleaned += batchSize
      }

      console.log(`임시 배정 만료 데이터 정리 완료: 총 ${totalProcessed}명 처리, ${totalCleaned}명 정리`)

      return {
        success: true,
        totalProcessed,
        totalCleaned,
        executedAt: now.toISOString()
      }

    } catch (error) {
      console.error('임시 배정 만료 데이터 정리 중 오류 발생:', error)
      throw new functions.https.HttpsError('internal', '임시 배정 데이터 정리 실패', error)
    }
  })

/**
 * 수동으로 임시 배정 만료 데이터 정리를 실행하는 HTTP 함수
 * 테스트용으로 사용할 수 있음
 */
export const manualCleanupExpiredTempAssignments = functions
  .region('asia-northeast3')
  .https.onCall(async (data, context) => {
    // 관리자 권한 확인 (필요시)
    // if (!context.auth?.token.admin) {
    //   throw new functions.https.HttpsError('permission-denied', '관리자 권한이 필요합니다.')
    // }

    const result = await cleanupExpiredTempAssignments(null)
    return result
  })
