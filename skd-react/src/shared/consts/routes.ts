import { AppRoutes } from '../types/routes'

export const getRouteMain = () => '/'
export const getRouteLogin = () => '/login'
export const getRouteStaff = () => '/staff'
export const getRouteVisitors = () => '/visitors'
export const getRouteEmployees = () => '/employees'
export const getRouteIdentifiers = () => '/identifiers'
export const getRouteLogs = () => '/logs'

export const AppRouteByPathPattern: Record<string, AppRoutes> = {
  [getRouteMain()]: 'main',
  [getRouteLogin()]: 'login',
  [getRouteStaff()]: 'staff',
  [getRouteVisitors()]: 'visitors',
  [getRouteEmployees()]: 'employees',
  [getRouteIdentifiers()]: 'identifiers',
  [getRouteLogs()]: 'logs',
}
