import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, ExternalLink, FileText, Printer } from 'lucide-react'
import { Club } from '../../constants'
import type { Student } from '../../models/Student'
import type { Attendance } from '../../models/Attendance'
import type { JewelSectionProgress } from '../../models/SparksHandbookProgress'
import { Button } from '../ui/Button'
import { useAttendanceStore } from '../../store/attendanceStore'
import { useSparksHandbookStore } from '../../store/sparksHandbookStore'
import * as userService from '../../services/userService'
import { downloadPdf, pdfBytesToBlob } from '../../lib/pdf/pdfDrawing'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { getPrivateProfile } from '../../services/studentPrivateService'
import {
  createSparksAchievementCardFilename,
  generateSparksAchievementCardPdf,
} from '../../lib/pdf/generateSparksAchievementCardPdf'
import {
  createTntAchievementCardFilename,
  generateTntAchievementCardPdf,
} from '../../lib/pdf/generateTntAchievementCardPdf'
import type { TntYearMap } from '../../lib/pdf/fillTntAchievementCard'
import {
  TNT_BOOKS,
  tntYearKey,
} from '../../lib/pdf/achievementMarks'

const EMPTY_PROGRESS: JewelSectionProgress[] = []

const teachersByIdPromise: { current: Promise<Map<string, string>> | null } = {
  current: null,
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T) {
  return new Promise<T>((resolve) => {
    const timer = window.setTimeout(() => resolve(fallback), ms)
    promise.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      () => {
        window.clearTimeout(timer)
        resolve(fallback)
      },
    )
  })
}

function teacherNames() {
  if (!teachersByIdPromise.current) {
    const loaded = userService
      .getTeachers()
      .then((teachers) => new Map(teachers.map((teacher) => [teacher.uid, teacher.displayName])))
      .catch(() => new Map<string, string>())
    teachersByIdPromise.current = withTimeout(loaded, 4000, new Map())
  }
  return teachersByIdPromise.current
}

function tntYears(marks: Record<string, string> | undefined): TntYearMap {
  return Object.fromEntries(
    TNT_BOOKS.map((item) => {
      const raw = marks?.[tntYearKey(item.id)]
      const year = raw ? Number(raw) : undefined
      return [item.id, year && !Number.isNaN(year) ? year : undefined]
    }),
  ) as TntYearMap
}

function inlinePdfBlocked() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

function openPdfUrl(url: string) {
  const opened = window.open(url, '_blank')
  if (opened) return
  const link = document.createElement('a')
  link.href = url
  link.target = '_blank'
  document.body.appendChild(link)
  link.click()
  link.remove()
}

function printPdfBytes(bytes: Uint8Array) {
  const url = URL.createObjectURL(pdfBytesToBlob(bytes))
  const iframe = document.createElement('iframe')
  iframe.title = '성취기록카드 인쇄'
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.position = 'fixed'
  iframe.style.left = '-10000px'
  iframe.style.top = '0'
  iframe.style.width = '840px'
  iframe.style.height = '1188px'
  iframe.style.border = '0'
  iframe.src = url
  document.body.appendChild(iframe)

  let settled = false
  const finish = () => {
    if (settled) return
    settled = true
    iframe.remove()
    URL.revokeObjectURL(url)
  }

  iframe.onload = () => {
    const win = iframe.contentWindow
    if (!win) {
      openPdfUrl(url)
      window.setTimeout(finish, 60_000)
      return
    }
    win.addEventListener('afterprint', finish, { once: true })
    win.focus()
    win.print()
    window.setTimeout(finish, 60_000)
  }
}

interface CardFile {
  bytes: Uint8Array
  filename: string
}

async function buildFilledCard(
  student: Student,
  progress: JewelSectionProgress[],
  attendance: Attendance[],
  teacherName: string,
): Promise<CardFile> {
  if (student.club === Club.SPARKS) {
    const bytes = await generateSparksAchievementCardPdf({
      student,
      progress,
      attendance,
      teacherName,
      ageBand: student.sparksAgeBand || 'grade1',
    })
    return {
      bytes,
      filename: createSparksAchievementCardFilename(student.name),
    }
  }

  if (student.club === Club.TNT) {
    const bytes = await generateTntAchievementCardPdf({
      student,
      attendance,
      years: tntYears(student.achievementMarks),
    })
    return {
      bytes,
      filename: createTntAchievementCardFilename(student.name),
    }
  }

  throw new Error('이 클럽의 성취기록카드는 아직 없습니다.')
}

export function FilledAchievementCard({
  student,
  onEdit,
}: {
  student: Student
  onEdit: () => void
}) {
  const progress = useSparksHandbookStore(
    (state) => state.studentProgresses.get(student.id) ?? EMPTY_PROGRESS,
  )
  const attendanceRecords = useAttendanceStore((state) => state.attendanceRecords)
  const attendance = useMemo(
    () => attendanceRecords.filter((record) => record.studentId === student.id),
    [attendanceRecords, student.id],
  )
  const sourceKey = useMemo(() => {
    const progressKey = progress
      .map(
        (item) =>
          `${item.id}:${item.completedDate.getTime()}:${item.kind}:${item.handbook}:${item.jewelType || ''}:${item.section?.major || ''}:${item.section?.minor || ''}`,
      )
      .join(',')
    const attendanceKey = attendance
      .map((item) => `${item.id}:${item.date.getTime()}:${item.status}:${item.notes || ''}`)
      .join(',')
    return JSON.stringify({
      id: student.id,
      club: student.club,
      name: student.name,
      gender: student.gender,
      birthDate: student.birthDate?.getTime() || null,
      churchName: student.churchName || '',
      postalCode: student.postalCode || '',
      address: student.address || '',
      parentName: student.parentName || '',
      parentPhone: student.parentPhone || '',
      parentRelation: student.parentRelation || '',
      email: student.email || '',
      homePhone: student.homePhone || '',
      studentPhone: student.studentPhone || '',
      referrer: student.referrer || '',
      futureHope: student.futureHope || '',
      clubRegisteredDate: student.clubRegisteredDate?.getTime() || student.createdAt?.getTime() || null,
      sparksAgeBand: student.sparksAgeBand || '',
      assignedTeacherId: student.assignedTeacherId || '',
      marks: student.achievementMarks || {},
      progressKey,
      attendanceKey,
    })
  }, [student, progress, attendance])

  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [file, setFile] = useState<CardFile | null>(null)
  const [phase, setPhase] = useState<'loading' | 'refreshing' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [inlineBlocked] = useState(inlinePdfBlocked)
  const previewUrlRef = useRef<string | null>(null)
  const requestId = useRef(0)
  const frameRef = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    const current = ++requestId.current
    let localUrl: string | null = null
    const delay = previewUrlRef.current ? 400 : 0
    const timer = window.setTimeout(() => {
      void (async () => {
        setPhase(previewUrlRef.current ? 'refreshing' : 'loading')
        setError('')
        try {
          const [names, privateProfile] = await Promise.all([
            teacherNames(),
            getPrivateProfile(student.id).catch(() => null),
          ])
          if (current !== requestId.current) return
          const cardStudent = privateProfile?.address
            ? { ...student, address: privateProfile.address }
            : student
          const nextFile = await buildFilledCard(
            cardStudent,
            progress,
            attendance,
            student.assignedTeacherId ? names.get(student.assignedTeacherId) || '' : '',
          )
          if (current !== requestId.current) return
          localUrl = URL.createObjectURL(pdfBytesToBlob(nextFile.bytes))
          if (current !== requestId.current) {
            URL.revokeObjectURL(localUrl)
            return
          }
          if (previewUrlRef.current && previewUrlRef.current !== localUrl) {
            URL.revokeObjectURL(previewUrlRef.current)
          }
          previewUrlRef.current = localUrl
          setPreviewUrl(localUrl)
          setFile(nextFile)
          setPhase('ready')
        } catch (buildError) {
          if (current !== requestId.current) return
          setPhase('error')
          const message = errorText(buildError, '성취기록카드를 만들지 못했습니다.')
          setError(message)
          notifyError(message)
        }
      })()
    }, delay)

    return () => {
      window.clearTimeout(timer)
      if (requestId.current === current) requestId.current += 1
    }
  }, [sourceKey, student, progress, attendance])

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
      }
    }
  }, [])

  const editHint =
    student.club === Club.SPARKS
      ? '입단, 담당교사, 출석상은 카드 항목 수정에서 저장하면 이 미리보기에 바로 반영됩니다.'
      : '출석 연도, 입단, 상은 카드 항목 수정에서 저장하면 이 미리보기에 바로 반영됩니다.'

  const handlePrint = () => {
    const win = frameRef.current?.contentWindow
    if (win) {
      win.focus()
      win.print()
      return
    }
    if (file) printPdfBytes(file.bytes)
  }

  return (
    <section className="space-y-3" aria-busy={phase === 'loading' || phase === 'refreshing'}>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={handlePrint} disabled={!file}>
          <Printer className="mr-2 h-4 w-4" />
          인쇄
        </Button>
        <Button
          type="button"
          onClick={() => {
            if (!file) return
            downloadPdf(file.bytes, file.filename)
            notifySuccess('PDF를 내려받았습니다.')
          }}
          disabled={!file}
        >
          <Download className="mr-2 h-4 w-4" />
          PDF로 내려받기
        </Button>
        <Button type="button" variant="outline" onClick={onEdit}>
          <FileText className="mr-2 h-4 w-4" />
          카드 항목 수정
        </Button>
        {inlineBlocked ? null : (
          <Button
            type="button"
            variant="outline"
            onClick={() => previewUrl && openPdfUrl(previewUrl)}
            disabled={!previewUrl}
          >
            <ExternalLink className="mr-2 h-4 w-4" />
            새 탭에서 열기
          </Button>
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        {student.name} 학생의 기록으로 채운 성취기록카드입니다. {editHint}
      </p>

      {phase === 'refreshing' ? (
        <p className="text-sm text-muted-foreground">미리보기를 다시 만들고 있습니다.</p>
      ) : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {phase === 'loading' && !previewUrl ? (
        <div className="flex min-h-96 items-center justify-center rounded-md border bg-white">
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <div className="h-5 w-5 animate-spin rounded-full border-b-2 border-primary" />
            성취기록카드를 만들고 있습니다.
          </div>
        </div>
      ) : null}

      {previewUrl && inlineBlocked ? (
        <div className="space-y-3 rounded-md border bg-white p-6">
          <p className="text-sm text-muted-foreground">
            이 브라우저에서는 채워진 성취기록카드가 화면 안에 보이지 않을 수 있습니다. 새 탭에서 연 뒤 인쇄하거나 저장하세요.
          </p>
          <Button type="button" onClick={() => openPdfUrl(previewUrl)}>
            <ExternalLink className="mr-2 h-4 w-4" />
            새 탭에서 열기
          </Button>
        </div>
      ) : null}

      {previewUrl && !inlineBlocked ? (
        <iframe
          ref={frameRef}
          title={`${student.name} 성취기록카드 미리보기`}
          src={`${previewUrl}#toolbar=0&navpanes=0`}
          className="mx-auto block h-[min(1120px,calc(100dvh-12.5rem))] min-h-[28rem] w-full max-w-4xl rounded-md border border-border bg-white"
        />
      ) : null}

      {previewUrl && !inlineBlocked ? (
        <p className="text-sm text-muted-foreground sm:hidden">
          미리보기가 보이지 않으면 새 탭에서 여세요.
        </p>
      ) : null}
    </section>
  )
}
