import { useEffect } from 'react'
import { User as PersonIcon } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar'
import { cn } from '../../lib/utils'
import type { ProfilePhotoKind } from '../../models/ProfilePhoto'
import { profilePhotoCacheKey } from '../../lib/profilePhoto'
import { useProfilePhotoStore } from '../../store/profilePhotoStore'

interface ProfileAvatarProps {
  kind: ProfilePhotoKind
  id: string
  name: string
  className?: string
  fallbackClassName?: string
}

function initials(name: string) {
  const trimmed = name.trim()
  if (!trimmed) return ''
  return trimmed.slice(0, 1)
}

export function ProfileAvatar({
  kind,
  id,
  name,
  className,
  fallbackClassName,
}: ProfileAvatarProps) {
  const key = profilePhotoCacheKey(kind, id)
  const dataUrl = useProfilePhotoStore((state) => state.photos[key])
  const loadPhoto = useProfilePhotoStore((state) => state.loadPhoto)

  useEffect(() => {
    void loadPhoto(kind, id)
  }, [kind, id, loadPhoto])

  const letter = initials(name)

  return (
    <Avatar
      key={dataUrl || 'fallback'}
      className={cn('h-10 w-10 bg-primary', className)}
    >
      {dataUrl ? (
        <AvatarImage src={dataUrl} alt="" className="object-cover" />
      ) : null}
      <AvatarFallback
        className={cn(
          'bg-primary text-sm font-medium text-primary-foreground',
          fallbackClassName,
        )}
      >
        {letter ? letter : <PersonIcon className="h-5 w-5" />}
      </AvatarFallback>
    </Avatar>
  )
}
