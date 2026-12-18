import { useSearchParams } from 'react-router-dom'
import { SectionTabs } from '../../components/layout/SectionTabs'

const sections = [
  { to: '/game-time', label: '게임시간', end: true },
  { to: '/game-time/reveal', label: '점수 공개', end: false },
] as const

export function GameTimeSectionNav() {
  const [searchParams] = useSearchParams()
  const query = new URLSearchParams()
  const date = searchParams.get('date')
  const program = searchParams.get('program')
  if (date) query.set('date', date)
  if (program) query.set('program', program)
  const search = query.toString()
  const suffix = search ? `?${search}` : ''

  return (
    <SectionTabs
      label="게임시간"
      items={sections.map((section) => ({
        ...section,
        to: `${section.to}${suffix}`,
      }))}
    />
  )
}
