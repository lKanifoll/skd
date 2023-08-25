import { LoginPage, MainPage, StaffPage, VisitorsPage } from '@/pages';
import { getRouteLogin, getRouteMain, getRouteStaff, getRouteVisitors } from '@/shared/consts/routes';
import { AppRoutes, AppRouterProps } from '@/shared/types/routes';

export const routeConfig: Record<AppRoutes, AppRouterProps> = {
    main: {
        path: getRouteMain(),
        element: <MainPage />,
        authOnly: true,
    },
    login: {
        path: getRouteLogin(),
        element: <LoginPage />,
    },
    staff: {
        path: getRouteStaff(),
        element: <StaffPage />,
        authOnly: true,
    },
    visitors: {
        path: getRouteVisitors(),
        element: <VisitorsPage />,
        authOnly: true,
    },
};
