import { Navigate, useLocation } from 'react-router-dom';
import { getRouteLogin } from '@/shared/consts/routes';

type RequireAuthProps = {
    children: JSX.Element;
};

export const RequireAuth = (props: RequireAuthProps) => {
    const { children } = props;
    const location = useLocation();

    const isAuth = localStorage.getItem('auth');

    if (!isAuth) {
        return <Navigate to={ getRouteLogin() } state={ { from: location } } replace />;
    }

    return children;
};
