import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import Cookies from 'js-cookie'
import { AuthActions, AuthState } from '../types/auth'

export const useAuthStore = create(
  immer<AuthState & AuthActions>((set, get) => ({
    isAuth: false,

    setIsAuth: (isAuth: boolean) => {
      set((state) => {
        state.isAuth = isAuth
      })
    },

    login: (token: string, exp: number) => {
      set((state) => {
        state.isAuth = true
        Cookies.set('token', token, { expires: exp })
      })
    },

    logout: () => {
      Cookies.remove('token')
      set((state) => {
        state.isAuth = false
      })
    },
  }))
)
