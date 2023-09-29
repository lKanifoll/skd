import { RouteProps } from 'react-router-dom'

export type AppRouterProps = RouteProps & {
  authOnly?: boolean
}

export type AppRoutes =
  | 'main'
  | 'login'
  | 'staff'
  | 'visitors'
  | 'identifiers'
  | 'logs'
  | 'employees'
