import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/Card'
import { useAuthStore } from '../../store/authStore'
import { signUpParent } from '../../services/parentAccountService'
import type { ParentGuardian } from '../../models/User'
import { errorText, notifyError, notifySuccess } from '../../lib/notify'
import { cn } from '../../lib/utils'

export default function ParentSignupPage() {
  const navigate = useNavigate()
  const signIn = useAuthStore((state) => state.signIn)
  const [guardianName, setGuardianName] = useState('')
  const [parentGuardian, setParentGuardian] = useState<ParentGuardian>('mother')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [childName, setChildName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setIsSubmitting(true)
    try {
      const loginPhone = await signUpParent({
        guardianName,
        parentGuardian,
        phone,
        password,
        childName,
      })
      await signIn(loginPhone, password)
      notifySuccess('가입했습니다. 선생님 승인을 기다려 주세요.')
      navigate('/dashboard', { replace: true })
    } catch (error) {
      notifyError(errorText(error, '가입에 실패했습니다.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl">학부모 가입</CardTitle>
          <CardDescription>
            휴대폰 번호로 가입합니다. 선생님이 자녀를 확인하기 전에는 출석과
            진도를 볼 수 없습니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="guardianName" className="text-sm font-medium">
                학부모 이름
              </label>
              <Input
                id="guardianName"
                value={guardianName}
                onChange={(event) => setGuardianName(event.target.value)}
                autoComplete="name"
                required
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">관계</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['mother', '엄마'],
                    ['father', '아빠'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={parentGuardian === value}
                    className={cn(
                      'h-11 rounded-md border text-sm font-medium',
                      parentGuardian === value
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'bg-background',
                    )}
                    onClick={() => setParentGuardian(value)}
                    disabled={isSubmitting}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="phone" className="text-sm font-medium">
                휴대폰 번호
              </label>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="01012345678"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                required
                disabled={isSubmitting}
              />
              <p className="text-xs text-muted-foreground">
                이 번호가 로그인 아이디입니다.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium">
                비밀번호
              </label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={6}
                  disabled={isSubmitting}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="childName" className="text-sm font-medium">
                자녀 이름
              </label>
              <Input
                id="childName"
                value={childName}
                onChange={(event) => setChildName(event.target.value)}
                placeholder="학생으로 등록된 이름"
                required
                disabled={isSubmitting}
              />
              <p className="text-xs text-muted-foreground">
                자녀가 더 있으면 승인 뒤에 추가로 요청할 수 있습니다.
              </p>
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? '가입 중...' : '가입하기'}
            </Button>

            <p className="text-center text-sm">
              <Link
                to="/login"
                className="text-primary underline-offset-4 hover:underline"
              >
                로그인으로 돌아가기
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
