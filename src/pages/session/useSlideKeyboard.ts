import { useEffect, useRef } from 'react'
import { slideKeyAction, type SlideKeyAction } from './sessionNavigation'

function typingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

export function useSlideKeyboard(onAction: (action: SlideKeyAction) => void) {
  const onActionRef = useRef(onAction)
  onActionRef.current = onAction

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const action = slideKeyAction(event.key)
      if (!action || typingTarget(event.target)) return
      if (event.key === ' ' && event.target instanceof HTMLElement) {
        const tag = event.target.tagName
        if (tag === 'BUTTON' || tag === 'A') return
      }
      event.preventDefault()
      onActionRef.current(action)
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
