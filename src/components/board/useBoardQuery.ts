import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { boardListQuery, parseBoardPage } from './boardModel'

export function useBoardQuery() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const page = parseBoardPage(params.get('page'))
  const listQuery = boardListQuery(params)

  const setQuery = useCallback(
    (next: string) => {
      setParams(
        (current) => {
          const updated = new URLSearchParams(current)
          if (next) updated.set('q', next)
          else updated.delete('q')
          updated.delete('page')
          return updated
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const setPage = useCallback(
    (next: number, replace = false) => {
      setParams(
        (current) => {
          const updated = new URLSearchParams(current)
          if (next > 1) updated.set('page', String(next))
          else updated.delete('page')
          return updated
        },
        { replace },
      )
    },
    [setParams],
  )

  return { q, page, listQuery, setQuery, setPage }
}
