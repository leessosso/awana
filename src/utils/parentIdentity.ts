import type { ParentGuardian } from '../models/User'

export const PARENT_LOGIN_DOMAIN = 'parent.awana.local'

const PARENT_PHONE_PATTERN = /^01[016789]\d{7,8}$/

export function normalizeParentPhone(input: string): string {
  return input.replace(/\D/g, '')
}

export function isParentPhone(input: string): boolean {
  return PARENT_PHONE_PATTERN.test(normalizeParentPhone(input))
}

/** 학부모 로그인 아이디(휴대폰 번호)를 Firebase Auth 이메일로 바꿉니다. 가입과 로그인이 같은 규칙을 씁니다. */
export function toParentLoginEmail(phone: string): string {
  const digits = normalizeParentPhone(phone)
  if (!PARENT_PHONE_PATTERN.test(digits)) {
    throw new Error('휴대폰 번호는 010으로 시작하는 10~11자리여야 합니다.')
  }
  return `${digits}@${PARENT_LOGIN_DOMAIN}`
}

export function formatParentPhone(phone: string): string {
  const digits = normalizeParentPhone(phone)
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
  }
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
  }
  return digits
}

export function parentGuardianLabel(guardian: ParentGuardian): string {
  return guardian === 'mother' ? '엄마' : '아빠'
}

export function formatParentDisplayName(
  childNames: string[],
  guardian: ParentGuardian,
): string {
  const names = childNames.map((name) => name.trim()).filter(Boolean)
  const label = parentGuardianLabel(guardian)
  if (names.length === 0) return label
  return `${names.join(', ')} ${label}`
}
