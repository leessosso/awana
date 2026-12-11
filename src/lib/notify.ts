import { toast } from '@/hooks/use-toast'

const QUIET_TOAST_ID = 'quiet-action'

export function notifySuccess(message: string) {
  toast({
    title: message,
    variant: 'success',
    duration: 2000,
  })
}

export function notifyError(message: string) {
  toast({
    title: message,
    variant: 'destructive',
    duration: 3000,
  })
}

/** 연타로 점수를 넣는 화면은 토스트를 쌓지 않고 같은 칸만 짧게 갈아 끼운다. */
export function notifyQuiet(message: string) {
  toast({
    id: QUIET_TOAST_ID,
    title: message,
    variant: 'quiet',
    duration: 1500,
  })
}

export function errorText(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}
