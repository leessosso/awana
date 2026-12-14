import { driveLinkLabel } from '../../utils/driveLinks'

export function DriveLinkChips({ links }: { links: string[] }) {
  if (links.length === 0) return null

  return (
    <div className="flex flex-wrap gap-2">
      {links.map((link, index) => (
        <a
          key={`${link}-${index}`}
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex max-w-full items-center rounded-full border border-border bg-muted px-3 py-1 text-sm text-foreground hover:bg-background"
        >
          <span className="truncate">
            {driveLinkLabel(link, index, links.length)}
          </span>
        </a>
      ))}
    </div>
  )
}
