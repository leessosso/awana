import { Outlet } from 'react-router-dom'
import { GameTimeSectionNav } from './GameTimeSectionNav'

export function GameTimeSectionLayout() {
  return (
    <div className="flex flex-col gap-3">
      <GameTimeSectionNav />
      <Outlet />
    </div>
  )
}
