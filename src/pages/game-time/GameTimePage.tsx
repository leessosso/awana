import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Trash2, Calendar, Save, Edit, X } from 'lucide-react'
import { useGameTimeStore } from '../../store/gameTimeStore'
import { useTeamActivityScoreStore } from '../../store/teamActivityScoreStore'
import { useAuthStore } from '../../store/authStore'
import type {
  ScoreEvent,
  GameTimeSessionFormData,
  GameTimeProgram,
} from '../../models/GameTimeScore'
import {
  gameScoreOptions,
  teamColors,
  calculateTotalScores,
} from '../../models/GameTimeScore'
import { Club } from '../../constants/clubs'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui'
import { Badge } from '../../components/ui'
import { Alert, AlertDescription } from '../../components/ui'
import { errorText, notifyError, notifyQuiet, notifySuccess } from '../../lib/notify'
import { choiceRowClass, groupHeadingClass } from '../../components/ui/typeScale'
import { koreanDateKey } from '../../utils/date'
import { canEditSaturdayRecord } from '../../utils/saturdayRecordLock'
import { SaturdayRecordLockNotice } from '../../components/attendance/SaturdayRecordLockNotice'
const TEAMS = ['green', 'yellow', 'blue', 'red'] as const

const teamButtonClassNames = {
  green: 'border-green-300 bg-green-50 text-green-700 hover:bg-green-100',
  yellow:
    'border-yellow-300 bg-yellow-50 text-yellow-700 hover:bg-yellow-100',
  blue: 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100',
  red: 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100',
} as const

export default function GameTimePage() {
  const { user } = useAuthStore()
  const [searchParams, setSearchParams] = useSearchParams()

  const selectedDate = searchParams.get('date') || koreanDateKey()
  const selectedProgram = (searchParams.get('program') as GameTimeProgram) || Club.SPARKS
  const canEditSelectedDate = canEditSaturdayRecord(user, selectedDate)

  const handleDateChange = (date: string) => {
    setIsEditing(false)
    setSearchParams({ date, program: selectedProgram })
  }

  const handleProgramChange = (program: string) => {
    setIsEditing(false)
    setSearchParams({ date: selectedDate, program })
  }

  // 통합 스토어 사용
  const {
    currentSession,
    isLoading,
    error,
    createGameTimeSession,
    updateGameTimeSession,
    deleteGameTimeSession,
  } = useGameTimeStore()
  const { currentSession: teamActivitySession } = useTeamActivityScoreStore()

  const [gameScores, setGameScores] = useState<ScoreEvent[]>([])
  const [isEditing, setIsEditing] = useState(false)

  // 세션이 로드되면 데이터 업데이트 (편집 중이 아닐 때만)
  useEffect(() => {
    if (!isEditing && currentSession) {
      // 기존 게임 점수와 응원점수를 합쳐서 게임 점수로 사용
      // (현재 모델은 cheerScores가 있지만 UI에서는 통합 관리하는 형태)
      const allScores = [
        ...(currentSession.gameScores || []),
        ...(currentSession.cheerScores || []),
      ]
      setGameScores(allScores)
    } else if (!isEditing && !currentSession) {
      setGameScores([])
    }
  }, [currentSession, isEditing])

  // 오늘 날짜인지 확인
  const isToday = () => selectedDate === koreanDateKey()

  // 게임 점수 추가/차감
  const handleAddGameScore = (
    team: 'green' | 'yellow' | 'blue' | 'red',
    score: number,
  ) => {
    if (!canEditSelectedDate) return
    const newScoreEvent: ScoreEvent = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      team,
      score,
    }
    setGameScores((prevScores) => [...prevScores, newScoreEvent])
    setIsEditing(true)
    const sign = score > 0 ? '+' : ''
    notifyQuiet(`${teamColors[team].name} 팀 ${sign}${score}점`)
  }

  // 게임 점수 삭제
  const handleDeleteGameScore = (id: string) => {
    if (!canEditSelectedDate) return
    const removed = gameScores.find((gs) => gs.id === id)
    setGameScores(gameScores.filter((gs) => gs.id !== id))
    setIsEditing(true)
    if (removed) {
      const sign = removed.score > 0 ? '+' : ''
      notifyQuiet(
        `${teamColors[removed.team].name} 팀 ${sign}${removed.score}점을 취소했습니다.`,
      )
    }
  }

  // 총점 계산
  const getGameTotals = () => {
    return calculateTotalScores(gameScores, [])
  }

  const getCombinedTotals = () => {
    const gameTotals = getGameTotals()
    const teamActivityTotals = teamActivitySession?.totalScores || {
      red: 0,
      yellow: 0,
      blue: 0,
      green: 0,
    }

    return {
      red: gameTotals.red + teamActivityTotals.red,
      yellow: gameTotals.yellow + teamActivityTotals.yellow,
      blue: gameTotals.blue + teamActivityTotals.blue,
      green: gameTotals.green + teamActivityTotals.green,
    }
  }

  // 최종 순위 계산
  const calculateRankings = () => {
    const totals = getCombinedTotals()
    const sorted = Object.entries(totals)
      .map(([team, score]) => ({ team, score }))
      .sort((a, b) => b.score - a.score)

    const rankings: Record<string, number> = {}
    let currentRank = 1
    let previousScore: number | null = null

    sorted.forEach(({ team, score }) => {
      if (previousScore !== null && score < previousScore) {
        currentRank = sorted.findIndex((s) => s.team === team) + 1
      }
      rankings[team] = currentRank
      previousScore = score
    })

    return rankings
  }

  // 저장
  const handleSave = async () => {
    if (!user || !canEditSelectedDate) return

    try {
      const sessionData: GameTimeSessionFormData = {
        date: new Date(selectedDate),
        program: selectedProgram,
        gameScores: gameScores,
        cheerScores: [], // 응원점수는 게임 점수에 통합하여 관리
      }

      if (currentSession) {
        await updateGameTimeSession(currentSession.id, sessionData)
        notifySuccess('게임 시간 점수를 수정했습니다.')
      } else {
        await createGameTimeSession(sessionData)
        notifySuccess('게임 시간 점수를 저장했습니다.')
      }
      setIsEditing(false)
    } catch (error) {
      notifyError(errorText(error, '게임 시간 점수를 저장하지 못했습니다.'))
    }
  }

  // 삭제
  const handleDelete = async () => {
    if (!currentSession || !canEditSelectedDate) return

    if (
      !confirm(`정말로 이 ${selectedProgram} 게임시간 기록을 삭제하시겠습니까?`)
    ) {
      return
    }

    try {
      await deleteGameTimeSession(currentSession.id)
      setGameScores([])
      notifySuccess('게임 시간 기록을 삭제했습니다.')
    } catch (error) {
      notifyError(errorText(error, '게임 시간 기록을 삭제하지 못했습니다.'))
    }
  }

  const gameTotals = getGameTotals()
  const teamActivityTotals = teamActivitySession?.totalScores || {
    red: 0,
    yellow: 0,
    blue: 0,
    green: 0,
  }
  const totals = getCombinedTotals()
  const rankings = calculateRankings()
  const recentScores = [...gameScores].reverse()

  return (
    <div className="flex min-h-0 flex-col gap-3 [@media(orientation:landscape)_and_(min-height:560px)]:h-[calc(100dvh-8rem)] [@media(orientation:landscape)_and_(min-height:560px)]:overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-2 shadow-sm">
        <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
        <Input
          type="date"
          value={selectedDate}
          onChange={(e) => handleDateChange(e.target.value)}
          className="w-[10.5rem]"
        />
        <div className={choiceRowClass}>
          <label className="flex cursor-pointer items-center gap-2 transition-opacity hover:opacity-80">
            <input
              type="radio"
              name="program"
              value={Club.SPARKS}
              checked={selectedProgram === Club.SPARKS}
              onChange={(e) => handleProgramChange(e.target.value)}
              className="h-4 w-4 cursor-pointer accent-primary"
            />
            <span className="text-sm font-medium">SPARKS</span>
          </label>
          <div className="h-4 w-px bg-border" />
          <label className="flex cursor-pointer items-center gap-2 transition-opacity hover:opacity-80">
            <input
              type="radio"
              name="program"
              value={Club.TNT}
              checked={selectedProgram === Club.TNT}
              onChange={(e) => handleProgramChange(e.target.value)}
              className="h-4 w-4 cursor-pointer accent-primary"
            />
            <span className="text-sm font-medium">T&T</span>
          </label>
        </div>
        <div className="ml-auto flex gap-2">
          {currentSession && isToday() && canEditSelectedDate ? (
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isLoading}
            >
              <Trash2 className="mr-1 h-4 w-4" />
              삭제
            </Button>
          ) : null}
          <Button
            onClick={handleSave}
            disabled={isLoading || !isEditing || !canEditSelectedDate}
          >
            {currentSession ? (
              <>
                <Edit className="mr-1 h-4 w-4" />
                수정
              </>
            ) : (
              <>
                <Save className="mr-1 h-4 w-4" />
                저장
              </>
            )}
          </Button>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive" className="shrink-0">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <SaturdayRecordLockNotice locked={!canEditSelectedDate} />

      <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(orientation:landscape)_and_(min-height:560px)]:flex-row-reverse">
        <section className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 [@media(orientation:landscape)_and_(min-height:560px)]:min-w-0 [@media(orientation:landscape)_and_(min-height:560px)]:flex-1 [@media(orientation:landscape)_and_(min-height:560px)]:content-start">
          {TEAMS.map((team) => {
            const teamInfo = teamColors[team]
            return (
              <div
                key={team}
                className={`flex flex-col gap-2 rounded-lg border-2 bg-background p-2 ${teamInfo.borderColor}`}
              >
                <div className="flex shrink-0 items-center gap-2">
                  <div className={`h-3 w-3 rounded-full ${teamInfo.bgColor}`} />
                  <h3 className="text-sm font-semibold">{teamInfo.name}</h3>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {gameScoreOptions.map((score) => (
                    <Button
                      key={score}
                      variant="outline"
                      onClick={() => handleAddGameScore(team, score)}
                      className={`h-12 touch-manipulation px-1 text-base font-semibold [@media(orientation:landscape)_and_(min-height:560px)]:h-[clamp(3.25rem,11vh,6.25rem)] ${teamButtonClassNames[team]}`}
                      disabled={isLoading || !canEditSelectedDate}
                    >
                      +{score}
                    </Button>
                  ))}
                </div>
              </div>
            )
          })}
        </section>

        <div className="flex min-h-0 flex-1 flex-col gap-3 [@media(orientation:landscape)_and_(min-height:560px)]:w-[clamp(17rem,32%,24rem)] [@media(orientation:landscape)_and_(min-height:560px)]:max-w-[24rem] [@media(orientation:landscape)_and_(min-height:560px)]:shrink-0">
          <section className="shrink-0 rounded-lg border bg-muted/50 p-2">
            <h2 className={`${groupHeadingClass} px-1 pb-2`}>최종 합계</h2>
            <div className="grid grid-cols-2 gap-1.5">
              {TEAMS.map((team) => {
                const teamInfo = teamColors[team]
                const rank = rankings[team]
                return (
                  <div
                    key={team}
                    className={`rounded-md border-2 bg-background px-2 py-1.5 ${teamInfo.borderColor}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <div
                        className={`h-2.5 w-2.5 rounded-full ${teamInfo.bgColor}`}
                      />
                      <span className="text-sm font-semibold">
                        {teamInfo.name}
                      </span>
                      <Badge
                        variant={rank === 1 ? 'default' : 'secondary'}
                        className="ml-auto px-1.5 py-0 text-[11px]"
                      >
                        {rank}등
                      </Badge>
                    </div>
                    <div className="text-xl font-bold leading-tight">
                      {totals[team]}점
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      게임 {gameTotals[team]} + 팀활동 {teamActivityTotals[team]}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="flex min-h-0 flex-1 flex-col rounded-lg border bg-card">
            <div className="flex shrink-0 items-center justify-between px-3 py-2">
              <h2 className={groupHeadingClass}>게임 점수 기록</h2>
              <span className="text-xs text-muted-foreground">
                {gameScores.length}건
              </span>
            </div>
            {recentScores.length > 0 ? (
              <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-2">
                {recentScores.map((event) => {
                  const teamInfo = teamColors[event.team]
                  return (
                    <div
                      key={event.id}
                      className="flex items-center justify-between rounded-md bg-muted/50 px-2 py-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={`h-2.5 w-2.5 rounded-full ${teamInfo.bgColor}`}
                        />
                        <span className="text-sm">
                          {teamInfo.name} {event.score > 0 ? '+' : ''}
                          {event.score}점
                        </span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteGameScore(event.id)}
                        disabled={isLoading || !canEditSelectedDate}
                        className="h-11 w-11 p-0"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="px-3 pb-3 text-sm text-muted-foreground">
                아직 추가된 게임 점수가 없습니다.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
