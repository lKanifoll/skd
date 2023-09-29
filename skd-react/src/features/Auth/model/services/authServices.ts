import { api } from '@/shared/api/api'
import { getRouteLogin } from '@/shared/consts/routes'
import { AuthData } from '../types/auth'

type AuthPropTypes = {
  login: string
  password: string
  captcha_solve: string
  captcha_token: string
}

export const getTokenByPassword = (props: AuthPropTypes) => {
  const { captcha_solve, captcha_token, login, password } = props
  return api.post<AuthData>(`${__API__}/api/v1${getRouteLogin()}`, {
    login,
    password,
    captcha_solve,
    captcha_token,
  })
}
