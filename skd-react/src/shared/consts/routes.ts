import { AppRoutes } from '../types/routes';


export const getRouteMain = () => '/';
export const getRouteLogin = () => '/login';
export const getRouteStaff = () => '/staff';
export const getRouteVisitors = () => '/visitors';

export const AppRouteByPathPattern: Record<string, AppRoutes> = {
    [getRouteMain()]: 'main',
    [getRouteLogin()]: 'login',
    [getRouteStaff()]: 'staff',
    [getRouteVisitors()]: 'visitors',
};
