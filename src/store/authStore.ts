import { create } from 'zustand'
import type { User, Theme } from '../models/User'
import {
  signIn,
  signOut,
  onAuthStateChange,
  getCurrentUser,
} from '../services/authService'
import * as userService from '../services/userService'
import { logger } from '../utils/logger'

interface AuthState {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  error: string | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  updateUser: (updates: Partial<User>) => void
  updateUserTheme: (theme?: Theme) => Promise<void>
  checkAuth: () => Promise<void>
  initializeAuth: () => void
  clearError: () => void
}

// 테스트 모드 체크 (환경 변수로 제어)
const isTestMode = import.meta.env.VITE_SKIP_AUTH === 'true'
const testEmail = import.meta.env.VITE_TEST_EMAIL
const testPassword = import.meta.env.VITE_TEST_PASSWORD

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  error: null,

  signIn: async (email: string, password: string) => {
    set({ isLoading: true, error: null })
    try {
      const user = await signIn(email, password)
      set({ user, isAuthenticated: true, isLoading: false })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '로그인에 실패했습니다.'
      set({
        error: message,
        isLoading: false,
      })
      throw error
    }
  },

  signOut: async () => {
    set({ isLoading: true })
    try {
      await signOut()
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
      })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '로그아웃에 실패했습니다.'
      set({
        error: message,
        isLoading: false,
      })
      throw error
    }
  },

  updateUser: (updates: Partial<User>) =>
    set((state) => ({
      user: state.user ? { ...state.user, ...updates } : null,
    })),

  updateUserTheme: async (theme?: Theme) => {
    const state = useAuthStore.getState()
    if (!state.user) {
      throw new Error('로그인이 필요합니다.')
    }

    try {
      await userService.updateUserTheme(state.user.uid, theme)

      // 로컬 상태 업데이트
      set((currentState) => ({
        user: currentState.user
          ? {
              ...currentState.user,
              theme: theme ?? currentState.user.theme,
            }
          : null,
      }))
    } catch (error) {
      logger.error('테마 설정 업데이트 실패', error)
      throw error
    }
  },

  initializeAuth: () => {
    // 테스트 모드이고 테스트 계정 정보가 있으면 자동 로그인
    if (isTestMode && testEmail && testPassword) {
      logger.debug('테스트 모드: 자동 로그인 시도', testEmail)
      // 자동 로그인 시도
      signIn(testEmail, testPassword)
        .then((user) => {
          set({
            user,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          })
          logger.debug('테스트 모드: 자동 로그인 성공', user.email)
        })
        .catch((error) => {
          logger.error('테스트 모드: 자동 로그인 실패', error)
          set({
            error:
              error instanceof Error
                ? error.message
                : '자동 로그인에 실패했습니다.',
            isLoading: false,
          })
        })
    }

    // 인증 상태 변경 리스너 설정
    const unsubscribe = onAuthStateChange((user) => {
      logger.debug(
        '인증 상태 변경',
        user ? '로그인됨' : '로그아웃됨',
        user?.email,
      )
      set((state) => ({
        user,
        isAuthenticated: !!user,
        isLoading: false,
        error: user ? null : state.error,
      }))
    })

    // 클린업 함수 반환 (필요시 사용)
    return unsubscribe
  },

  checkAuth: async () => {
    // 테스트 모드이고 테스트 계정 정보가 있으면 자동 로그인 시도
    if (isTestMode && testEmail && testPassword) {
      set({ isLoading: true })
      try {
        const user = await signIn(testEmail, testPassword)
        set({
          user,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        })
        return
      } catch (error) {
        logger.error('테스트 모드: 자동 로그인 실패', error)
        set({
          error:
            error instanceof Error
              ? error.message
              : '자동 로그인에 실패했습니다.',
          isLoading: false,
        })
        return
      }
    }

    set({ isLoading: true })
    try {
      // 현재 인증 상태를 즉시 확인
      const user = await getCurrentUser()
      set({
        user,
        isAuthenticated: !!user,
        isLoading: false,
      })
    } catch (error) {
      logger.error('인증 체크 실패', error)
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
      })
    }
  },

  clearError: () => set({ error: null }),
}))
