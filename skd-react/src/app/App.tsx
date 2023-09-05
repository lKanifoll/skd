import { Suspense, memo } from 'react';
import { AppContent } from './providers/route';
import { LoginPage } from '@/pages';
import { ThemeProvider } from '@mui/material';
import { classNames } from '@/shared/lib/classNames/classNames';
import { theme } from '@/shared/consts/theme';

import './index.scss';

const App = memo(() => {
    const isAuth = localStorage.getItem('auth');

    return (
        <ThemeProvider theme={ theme }>
            <div className={ classNames("app") } >
                <Suspense fallback="">
                    {
                        isAuth ? <AppContent /> : <LoginPage />
                    }
                </Suspense>
            </div>
        </ThemeProvider>
    );
});

export default App;
