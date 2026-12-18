import { Outlet } from 'react-router-dom'
import { HandbookSectionNav } from './HandbookSectionNav'

export function HandbookSectionLayout() {
  return (
    <div className="space-y-6">
      <HandbookSectionNav />
      <Outlet />
    </div>
  )
}
