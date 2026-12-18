import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
import { pageTitleClass, sectionHeadingClass } from './typeScale'

export function PageTitle({
  className,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return <h1 className={cn(pageTitleClass, className)} {...props} />
}

export function SectionHeading({
  className,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn(sectionHeadingClass, className)} {...props} />
}
