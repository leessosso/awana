import { useLayoutEffect, useRef, type ReactNode } from 'react'

const MIN_SCALE = 0.04

export function FitSlideContent({ children }: { children: ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const box = boxRef.current
    const content = contentRef.current
    if (!box || !content) return

    const setScale = (scale: number) => {
      content.style.setProperty('--fit', String(scale))
    }
    const setNowrap = (nowrap: boolean) => {
      content.dataset.nowrap = nowrap ? 'true' : 'false'
    }
    const fits = () => {
      const available = box.getBoundingClientRect()
      const actual = content.getBoundingClientRect()
      if (actual.height > available.height + 0.5 || actual.width > available.width + 0.5) return false

      // 가운데 정렬된 글은 왼쪽으로도 넘칠 수 있다. 줄 끝의 공백은 측정에서 제외한다.
      const range = document.createRange()
      const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT)
      let node: Node | null
      while ((node = walker.nextNode())) {
        const text = node.textContent ?? ''
        for (const match of text.matchAll(/\S+/g)) {
          const start = match.index ?? 0
          range.setStart(node, start)
          range.setEnd(node, start + match[0].length)
          for (const rect of Array.from(range.getClientRects())) {
            if (rect.width > 0 && (rect.left < available.left - 0.5 || rect.right > available.right + 0.5)) {
              return false
            }
          }
        }
      }
      return true
    }
    const search = () => {
      setScale(1)
      if (fits()) return 1
      let low = MIN_SCALE
      let high = 1
      setScale(low)
      if (!fits()) return low
      for (let i = 0; i < 12; i += 1) {
        const middle = (low + high) / 2
        setScale(middle)
        if (fits()) low = middle
        else high = middle
      }
      setScale(low)
      return low
    }

    const update = () => {
      if (box.clientWidth === 0 || box.clientHeight === 0) return
      content.style.removeProperty('height')
      content.style.removeProperty('justify-content')
      const lines = content.querySelector<HTMLElement>('.slide-lines')
      lines?.style.removeProperty('flex')
      lines?.style.removeProperty('justify-content')

      // 입력한 줄바꿈을 우선 유지하고, 너무 작아질 때만 줄을 나눈다.
      setNowrap(true)
      const single = search()
      if (single < 0.75) {
        setNowrap(false)
        const wrapped = search()
        if (wrapped <= single * 1.15) {
          setNowrap(true)
          setScale(single)
        }
      }
      const fitted = fits()
      box.dataset.overflow = fitted ? 'false' : 'true'

      // 글씨를 더 키우면 가로로 넘치는 경우, 남는 세로 공간은 항목 사이 간격에 나눠 쓴다.
      if (fitted && content.children.length > 1) {
        const available = box.getBoundingClientRect().height
        const actual = content.getBoundingClientRect().height
        const target = Math.min(available * 0.9, actual + Math.min((available - actual) * 0.5, available * 0.12))
        if (target > actual + 1) {
          content.style.height = String(target) + 'px'
          content.style.justifyContent = 'space-between'
          if (lines && lines.children.length > 1) {
            lines.style.flex = '1 1 auto'
            lines.style.justifyContent = 'space-evenly'
          }
        }
      }
    }

    update()
    let frame = 0
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null
    observer?.observe(box)
    document.fonts?.addEventListener('loadingdone', schedule)
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      document.fonts?.removeEventListener('loadingdone', schedule)
    }
  }, [children])

  return (
    <div ref={boxRef} className="slide-fit">
      <div ref={contentRef} className="slide-fit-content">
        {children}
      </div>
    </div>
  )
}
