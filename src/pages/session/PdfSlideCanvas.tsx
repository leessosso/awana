import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'

type BoxSize = { width: number; height: number }

export function PdfSlideCanvas({
  doc,
  page,
  title,
}: {
  doc: PDFDocumentProxy
  page: number
  title: string
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [size, setSize] = useState<BoxSize>({ width: 0, height: 0 })

  useEffect(() => {
    const node = containerRef.current
    if (!node) return
    const update = () => {
      const rect = node.getBoundingClientRect()
      const width = Math.floor(rect.width)
      const height = Math.floor(rect.height)
      setSize((previous) =>
        previous.width === width && previous.height === height ? previous : { width, height },
      )
    }
    update()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || size.width <= 0 || size.height <= 0) return

    let cancelled = false
    let renderTask: RenderTask | null = null
    const clampedPage = Math.min(Math.max(1, page), doc.numPages)

    void doc
      .getPage(clampedPage)
      .then((pdfPage) => {
        if (cancelled) return
        const baseViewport = pdfPage.getViewport({ scale: 1 })
        const fitScale = Math.min(size.width / baseViewport.width, size.height / baseViewport.height)
        if (!Number.isFinite(fitScale) || fitScale <= 0) return

        const dpr = Math.min(window.devicePixelRatio || 1, 3)
        const viewport = pdfPage.getViewport({ scale: fitScale * dpr })
        const cssWidth = Math.max(1, Math.round(baseViewport.width * fitScale))
        const cssHeight = Math.max(1, Math.round(baseViewport.height * fitScale))

        const context = canvas.getContext('2d')
        if (!context) return

        canvas.width = Math.max(1, Math.round(viewport.width))
        canvas.height = Math.max(1, Math.round(viewport.height))
        canvas.style.width = `${cssWidth}px`
        canvas.style.height = `${cssHeight}px`

        renderTask = pdfPage.render({
          canvas,
          canvasContext: context,
          viewport,
        })
        return renderTask.promise
      })
      .catch(() => {
        // 빠르게 장을 넘길 때 이전 렌더 취소는 정상 흐름이다.
      })

    return () => {
      cancelled = true
      renderTask?.cancel()
    }
  }, [doc, page, size.width, size.height])

  return (
    <div ref={containerRef} className="flex h-full w-full items-center justify-center overflow-hidden bg-black">
      <canvas ref={canvasRef} aria-label={`${title} ${page}쪽`} className="block max-h-full max-w-full" />
    </div>
  )
}
