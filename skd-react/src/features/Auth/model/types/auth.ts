import { AuthUser } from '@/entities/User'

export interface AuthState {
  isAuth: boolean
}

export interface AuthActions {
  login: (token: string, exp: number) => void
  logout: () => void
  setIsAuth: (flag: boolean) => void
}

export type AuthData = {
  user: AuthUser
  token: string
}

export type AuthFormData = {
  login: string
  password: string
  captcha: string
}
