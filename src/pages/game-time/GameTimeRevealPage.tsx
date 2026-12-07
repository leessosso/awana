import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Trophy } from 'lucide-react'
import { Button, Input, Badge } from '../../components/ui'
import { Alert, AlertDescription } from '../../components/ui/Alert'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Club } from '../../constants/clubs'
import { calculateTotalScores, teamColors, type GameTimeProgram } from '../../models/GameTimeScore'
import { useGameTimeStore } from '../../store/gameTimeStore'
import { useTeamActivityScoreStore } from '../../store/teamActivityScoreStore'

type TeamKey = 'green' | 'yellow' | 'blue' | 'red'

const teamOrder: TeamKey[] = ['green', 'yellow', 'blue', 'red']
const TEAM_ROLL_DURATION_MS = 2100
const TEAM_ROLL_GAP_MS = 220
const TEAM_ROLL_STEP_MS = TEAM_ROLL_DURATION_MS + TEAM_ROLL_GAP_MS

function getKoreanDateString () {
  const now = new Date()
  const koreanTime = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  return koreanTime.toISOString().split('T')[0]
}

function parseProgram (program: string | null): GameTimeProgram {
  return program === Club.TNT ? Club.TNT : Club.SPARKS
}

function calculateRankings (scores: Record<TeamKey, number>): Record<TeamKey, number> {
  const sorted = Object.entries(scores)
    .map(([team, score]) => ({ team: team as TeamKey, score }))
    .sort((a, b) => b.score - a.score)

  const rankings = {} as Record<TeamKey, number>
  let currentRank = 1
  let previousScore: number | null = null

  sorted.forEach(({ team, score }, index) => {
    if (previousScore !== null && score < previousScore) {
      currentRank = index + 1
    }
    rankings[team] = currentRank
    previousScore = score
  })

  return rankings
}

const resultTones = {
  green: {
    card: 'border-green-300 bg-green-50 dark:border-green-400/70 dark:bg-green-950/50',
    title: 'text-green-700 dark:text-green-300',
  },
  yellow: {
    card: 'border-yellow-300 bg-yellow-50 dark:border-yellow-400/70 dark:bg-yellow-950/40',
    title: 'text-yellow-700 dark:text-yellow-300',
  },
  blue: {
    card: 'border-blue-300 bg-blue-50 dark:border-blue-400/70 dark:bg-blue-950/50',
    title: 'text-blue-700 dark:text-blue-300',
  },
  red: {
    card: 'border-red-300 bg-red-50 dark:border-red-400/70 dark:bg-red-950/50',
    title: 'text-red-700 dark:text-red-300',
  },
  neutral: {
    card: 'border-amber-500/70 bg-amber-50/60 dark:border-amber-400/60 dark:bg-black/35',
    title: 'text-amber-700 dark:text-amber-300',
  },
} as const

function ResultTrophy ({
  visible,
  large,
  flip = false,
}: {
  visible: boolean
  large: boolean
  flip?: boolean
}) {
  return (
    <span className={`inline-flex shrink-0 ${flip ? '-scale-x-100' : ''}`}>
      <Trophy
        aria-hidden
        className={`text-amber-500 transition duration-500 ease-out ${
          large ? 'size-[clamp(3rem,62cqh,16rem)]' : 'size-12 md:size-16'
        } ${visible ? 'scale-100 opacity-100' : 'scale-75 opacity-0'}`}
      />
    </span>
  )
}

function RollingNumber ({
  target,
  seed,
  delayMs = 0,
  className,
}: {
  target: number
  seed: number
  delayMs?: number
  className?: string
}) {
  const targetDigits = Math.max(4, String(Math.max(target, 0)).length)
  const targetString = String(Math.max(target, 0)).padStart(targetDigits, '0')
  const getMaskedValue = () => '0'.repeat(targetDigits)

  const [displayValue, setDisplayValue] = useState(getMaskedValue)

  useEffect(() => {
    setDisplayValue(getMaskedValue())
    if (seed === 0) return
    const startAt = Date.now() + delayMs
    const durationMs = TEAM_ROLL_DURATION_MS
    const timer = setInterval(() => {
      const now = Date.now()
      if (now < startAt) return

      const progress = Math.min(1, (now - startAt) / durationMs)
      const lockedCount = Math.floor(progress * targetDigits)
      const nextValue = targetString
        .split('')
        .map((digit, index) => (index < lockedCount ? digit : String(Math.floor(Math.random() * 10))))
        .join('')

      setDisplayValue(progress >= 1 ? targetString : nextValue)
      if (progress >= 1) {
        clearInterval(timer)
      }
    }, 50)

    return () => clearInterval(timer)
  }, [targetString, targetDigits, seed, delayMs])

  return (
    <div
      className={
        className ??
        'font-mono text-4xl font-black tracking-[0.16em] tabular-nums md:text-6xl'
      }
    >
      {displayValue}
    </div>
  )
}

export default function GameTimeRevealPage () {
  // @ts-ignore
  const [searchParams, ] = useSearchParams()
  const [selectedDate, setSelectedDate] = useState(searchParams.get('date') || getKoreanDateString())
  const [selectedProgram, setSelectedProgram] = useState<GameTimeProgram>(
    parseProgram(searchParams.get('program'))
  )
  const [revealSeed, setRevealSeed] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const [isRankVisible, setIsRankVisible] = useState(false)
  const [isFinalVisible, setIsFinalVisible] = useState(false)

  const {
    currentSession: gameSession,
    isLoading: gameLoading,
    error: gameError,
    fetchGameTimeSession,
  } = useGameTimeStore()
  const {
    currentSession: teamSession,
    isLoading: teamLoading,
    error: teamError,
    fetchTeamActivitySession,
  } = useTeamActivityScoreStore()

  useEffect(() => {
    if (!selectedDate) return
    const date = new Date(selectedDate)
    fetchGameTimeSession(date, selectedProgram)
    fetchTeamActivitySession(date, selectedProgram)
    setRevealSeed(0)
    setIsRankVisible(false)
    setIsFinalVisible(false)
  }, [selectedDate, selectedProgram, fetchGameTimeSession, fetchTeamActivitySession])

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    onFullscreenChange()
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  const gameTotals = useMemo(() => {
    const allGameScores = [
      ...(gameSession?.gameScores || []),
      ...(gameSession?.cheerScores || []),
    ]
    return calculateTotalScores(allGameScores, [])
  }, [gameSession])

  const teamTotals = teamSession?.totalScores || {
    red: 0,
    yellow: 0,
    blue: 0,
    green: 0,
  }

  const combinedTotals: Record<TeamKey, number> = {
    red: gameTotals.red + teamTotals.red,
    yellow: gameTotals.yellow + teamTotals.yellow,
    blue: gameTotals.blue + teamTotals.blue,
    green: gameTotals.green + teamTotals.green,
  }

  const rankings = calculateRankings(combinedTotals)
  const winningTeams = teamOrder.filter((team) => rankings[team] === 1)
  const winnerScore = winningTeams.length > 0 ? combinedTotals[winningTeams[0]] : 0
  const winnerLabel = winningTeams.map((team) => `${teamColors[team].name}팀`).join(', ')
  const isLoading = gameLoading || teamLoading
  const error = gameError || teamError

  const startReveal = () => {
    setRevealSeed((prev) => prev + 1)
  }

  const toggleFullscreen = async () => {
    const stage = stageRef.current
    if (!stage) return

    try {
      if (!document.fullscreenElement) {
        await stage.requestFullscreen()
        return
      }
      await document.exitFullscreen()
    } catch (_error) {
      // 전체화면 거부 시에도 앱 흐름은 유지
    }
  }

  useEffect(() => {
    if (revealSeed === 0) return
    setIsRankVisible(false)
    setIsFinalVisible(false)
    const lastTeamDelay = (teamOrder.length - 1) * TEAM_ROLL_STEP_MS
    const rollingDuration = TEAM_ROLL_DURATION_MS
    const visibleAfterMs = lastTeamDelay + rollingDuration + 120
    const timer = setTimeout(() => {
      setIsRankVisible(true)
      setIsFinalVisible(true)
    }, visibleAfterMs)
    return () => clearTimeout(timer)
  }, [revealSeed])

  const resultTone =
    isRankVisible && winningTeams.length === 1
      ? resultTones[winningTeams[0]]
      : resultTones.neutral

  const scoreDigitClass = isFullscreen
    ? 'font-mono font-black leading-none tracking-[0.06em] tabular-nums text-[clamp(3rem,68cqh,24rem)]'
    : 'font-mono text-4xl font-black tracking-[0.16em] tabular-nums md:text-6xl'

  return (
    <div
      ref={stageRef}
      className={
        isFullscreen
          ? 'flex h-dvh w-dvw max-w-none flex-col gap-[clamp(0.75rem,2vmin,1.75rem)] overflow-hidden rounded-none border-0 bg-gradient-to-b from-background via-muted/30 to-muted/60 p-[clamp(1rem,2.5vmin,2.75rem)] text-foreground dark:from-slate-950 dark:via-slate-900 dark:to-black'
          : 'min-h-[calc(100vh-4rem)] space-y-6 rounded-xl border bg-gradient-to-b from-background via-muted/30 to-muted/60 p-4 text-foreground dark:from-slate-950 dark:via-slate-900 dark:to-black md:p-8'
      }
    >
      <div className="flex shrink-0 flex-col gap-4 md:flex-row md:items-center md:justify-end">
        <div className="flex flex-wrap gap-2 items-center">
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="h-11 w-auto"
          />
          <div className="flex h-11 items-center gap-3 rounded-md border bg-background/80 px-3 dark:bg-slate-900/70">
            <label className="text-sm flex items-center gap-2">
              <input
                type="radio"
                name="program"
                value={Club.SPARKS}
                checked={selectedProgram === Club.SPARKS}
                onChange={(e) => setSelectedProgram(e.target.value as GameTimeProgram)}
              />
              SPARKS
            </label>
            <label className="text-sm flex items-center gap-2">
              <input
                type="radio"
                name="program"
                value={Club.TNT}
                checked={selectedProgram === Club.TNT}
                onChange={(e) => setSelectedProgram(e.target.value as GameTimeProgram)}
              />
              T&T
            </label>
          </div>
          <Button
            onClick={startReveal}
            disabled={isLoading}
            className="h-11 bg-amber-500 px-6 font-bold text-white shadow-md hover:bg-amber-600"
          >
            점수 공개 시작
          </Button>
          <Button variant="outline" className="h-11" onClick={toggleFullscreen}>
            {isFullscreen ? '전체화면 종료' : '전체화면 전환'}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card
        className={`border-2 ${resultTone.card} ${
          isFullscreen ? 'flex h-[40%] min-h-0 shrink-0 flex-col' : 'shrink-0'
        }`}
      >
        <CardContent
          className={
            isFullscreen
              ? 'flex h-full min-h-0 items-center px-[clamp(1rem,3vmin,2.5rem)] [container-type:size]'
              : 'px-4 py-5 md:px-6'
          }
        >
          <div className="flex h-full w-full items-center justify-center gap-[clamp(0.75rem,4cqh,3rem)]">
            <ResultTrophy visible={isRankVisible} large={isFullscreen} flip />
            <div className="min-w-0 text-center">
              <div
                className={`font-black ${resultTone.title} ${
                  isFullscreen
                    ? 'text-[clamp(2.25rem,34cqh,14rem)] leading-none'
                    : 'text-4xl leading-tight md:text-5xl'
                }`}
              >
                {isRankVisible
                  ? winningTeams.length > 1
                    ? `공동 우승: ${winnerLabel}`
                    : `1등: ${winnerLabel}`
                  : revealSeed === 0
                    ? '점수 공개 대기 중'
                    : '순위 집계 중...'}
              </div>
              <div
                className={`font-mono font-bold tabular-nums text-foreground/80 ${
                  isFullscreen
                    ? 'mt-[0.4cqh] text-[clamp(1.5rem,16cqh,6rem)] tracking-[0.12em]'
                    : 'mt-1 text-2xl tracking-[0.14em] md:text-3xl'
                }`}
              >
                {isFinalVisible
                  ? String(Math.max(winnerScore, 0)).padStart(4, '0')
                  : '0000'}
              </div>
              <div
                className={`text-muted-foreground ${
                  isFullscreen
                    ? 'mt-[0.6cqh] text-[clamp(0.9rem,8cqh,2.5rem)]'
                    : 'mt-1 text-sm'
                }`}
              >
                {isFinalVisible
                  ? winningTeams.length > 1
                    ? '공동 우승 점수'
                    : '우승 점수'
                  : '최종 점수'}
              </div>
            </div>
            <ResultTrophy visible={isRankVisible} large={isFullscreen} />
          </div>
        </CardContent>
      </Card>

      <div
        className={
          isFullscreen
            ? 'grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-[clamp(0.75rem,2vmin,1.5rem)]'
            : 'grid grid-cols-1 gap-4 md:grid-cols-2'
        }
      >
        {teamOrder.map((team, index) => {
          const info = teamColors[team]
          return (
            <Card
              key={team}
              className={`border-2 bg-background/80 dark:bg-black/35 ${info.borderColor} ${
                isFullscreen ? 'flex h-full min-h-0 flex-col' : ''
              }`}
            >
              <CardHeader
                className={
                  isFullscreen
                    ? 'shrink-0 space-y-0 p-[clamp(0.75rem,2vmin,1.5rem)] pb-[clamp(0.25rem,1vmin,0.75rem)]'
                    : 'pb-2'
                }
              >
                <CardTitle
                  className={`flex items-center gap-2 ${
                    isFullscreen ? 'text-[clamp(1.15rem,2.8vmin,3rem)]' : ''
                  }`}
                >
                  <span className={`h-3 w-3 rounded-full ${info.bgColor}`} />
                  {info.name}팀
                  <Badge
                    variant={isRankVisible && rankings[team] === 1 ? 'default' : 'secondary'}
                    className="ml-auto"
                  >
                    {isRankVisible ? `${rankings[team]}등` : revealSeed === 0 ? '대기중' : '공개중'}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent
                className={
                  isFullscreen
                    ? 'flex min-h-0 flex-1 items-center justify-center p-[clamp(0.5rem,2vmin,1.5rem)] [container-type:size]'
                    : 'text-center'
                }
              >
                <RollingNumber
                  target={combinedTotals[team]}
                  seed={revealSeed}
                  delayMs={index * TEAM_ROLL_STEP_MS}
                  className={scoreDigitClass}
                />
              </CardContent>
            </Card>
          )
        })}
      </div>

    </div>
  )
}
