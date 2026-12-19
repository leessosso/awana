import { Navigate, useSearchParams } from 'react-router-dom'

export default function ChurchStatisticsPage() {
  const [searchParams] = useSearchParams()
  const query = searchParams.toString()
  return (
    <Navigate
      to={`/reports/student-statistics${query ? `?${query}` : ''}`}
      replace
    />
  )
}
