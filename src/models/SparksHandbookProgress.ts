// SPARKS 핸드북 진도 모델

export enum SparksHandbook {
  HANG_GLIDER = 'hang_glider',
  WING_RUNNER = 'wing_runner',
  SKY_STORMER = 'sky_stormer',
}

export enum JewelType {
  RED = 'red', // 빨강보석
  GREEN = 'green', // 초록보석
}

export enum ReviewType {
  REVIEW = 'review', // 복습과정
}

export type SparksProgressKind = 'rank' | 'jewel' | 'review' | 'workbook'

export type SparksWorkbookTrack = 'takeoff' | 'passenger' | 'passport' | 'landing'

// 보석 섹션 번호 (예: 1:1, 1:2, 1:3, 1:4, 2:1, ... 4:4)
export interface JewelSection {
  major: number // 1-4
  minor: number // 1-4
}

// 핸드북 한 칸의 통과 기록. kind가 없으면 보석이다.
export interface JewelSectionProgress {
  id: string
  studentId: string
  handbook: SparksHandbook
  kind: SparksProgressKind
  completedDate: Date
  completedBy: string
  jewelType?: JewelType
  section?: JewelSection
  rankIndex?: number
  reviewIndex?: number
  reviewLabel?: string
  workbookTrack?: SparksWorkbookTrack
  workbookIndex?: number
}

export interface SparksPhaseCounts {
  rankCompleted: number
  redCompleted: number
  greenCompleted: number
  reviewCompleted: number
  reviewTotal: number
  workbookCompleted: number
  workbookTotal: number
}

export type SparksNextStep =
  | {
      kind: 'rank'
      handbook: SparksHandbook
      rankIndex: number
      label: string
    }
  | {
      kind: 'jewel'
      handbook: SparksHandbook
      jewelType: JewelType
      section: JewelSection
      label: string
    }
  | {
      kind: 'review'
      handbook: SparksHandbook
      reviewIndex: number
      reviewLabel: string
      label: string
    }
  | {
      kind: 'workbook'
      handbook: SparksHandbook
      workbookTrack: SparksWorkbookTrack
      workbookIndex: number
      label: string
    }

export type SparksProgressWrite =
  | {
      studentId: string
      handbook: SparksHandbook
      completedDate: Date
      kind: 'rank'
      rankIndex: number
    }
  | {
      studentId: string
      handbook: SparksHandbook
      completedDate: Date
      kind: 'jewel'
      jewelType: JewelType
      section: JewelSection
    }
  | {
      studentId: string
      handbook: SparksHandbook
      completedDate: Date
      kind: 'review'
      reviewIndex: number
    }
  | {
      studentId: string
      handbook: SparksHandbook
      completedDate: Date
      kind: 'workbook'
      workbookTrack: SparksWorkbookTrack
      workbookIndex: number
    }

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never

export type SparksProgressDraft = DistributiveOmit<SparksProgressWrite, 'completedDate'>

// 학생의 핸드북 진도 요약 (화면 표시용)
export interface StudentHandbookSummary {
  studentId: string
  currentHandbook: SparksHandbook | null // 다음에 이어서 할 핸드북
  currentPhase: SparksProgressKind | null
  currentJewelType: JewelType | null // 다음에 할 보석. 다른 단계면 null
  lastCompletedSection: JewelSection | null // 마지막으로 완료한 보석 섹션
  lastCompletedDate: Date | null // 마지막 완료 날짜
  nextStep: SparksNextStep | null
  phases: Record<SparksHandbook, SparksPhaseCounts>
  hangGliderProgress: {
    redCompleted: number // 완료한 빨강보석 섹션 수 (최대 16)
    greenCompleted: number // 완료한 초록보석 섹션 수 (최대 16)
  }
  wingRunnerProgress: {
    redCompleted: number
    greenCompleted: number
  }
  skyStormerProgress: {
    redCompleted: number
    greenCompleted: number
  }
}

// 보석 섹션 통과 기록 생성/수정용 데이터
export interface JewelSectionProgressFormData {
  studentId: string
  handbook: SparksHandbook
  jewelType: JewelType
  section: JewelSection
  completedDate: Date
}
