import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  detectInstallEnvironment,
  installGuideFor,
  readInstallSignals,
  type InstallGuide,
} from '../lib/pwaInstall'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

// 설치 창 이벤트는 화면이 그려지기 전에 올 수 있어 모듈을 불러올 때 미리 받아 둔다.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    installed = true
    emit()
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function snapshot() {
  return `${deferredPrompt ? 1 : 0}${installed ? 1 : 0}`
}

export function useInstallPrompt() {
  useSyncExternalStore(subscribe, snapshot, () => '00')
  return {
    canPromptInstall: deferredPrompt !== null,
    installed,
    promptInstall: async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
      const prompt = deferredPrompt
      if (!prompt) return 'unavailable'
      deferredPrompt = null
      emit()
      try {
        await prompt.prompt()
        const choice = await prompt.userChoice
        return choice.outcome
      } catch {
        return 'unavailable'
      }
    },
  }
}

export function useInstallGuide(): InstallGuide {
  const { canPromptInstall, installed } = useInstallPrompt()
  const [signals, setSignals] = useState(() => readInstallSignals(canPromptInstall))

  useEffect(() => {
    setSignals(readInstallSignals(canPromptInstall))
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(display-mode: standalone)')
    const update = () => setSignals(readInstallSignals(canPromptInstall))
    media.addEventListener?.('change', update)
    return () => media.removeEventListener?.('change', update)
  }, [canPromptInstall, installed])

  if (installed) return 'installed'
  return installGuideFor(detectInstallEnvironment(signals), canPromptInstall)
}

/** 메뉴 안에서 쓰는 항목. 이미 홈 화면 앱으로 열었으면 보이지 않는다. */
export function useInstallAppVisible() {
  return useInstallGuide() !== 'installed'
}
