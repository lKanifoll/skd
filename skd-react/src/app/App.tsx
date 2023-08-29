import { Suspense, memo } from 'react';
import { ConfigProvider } from 'antd';
import { AppContent } from './providers/route';
import { light } from './styles/theme';
import { LoginPage } from '@/pages';

import './styles/index.scss';

const App = memo(() => {

    const isAuth = localStorage.getItem('auth');

    // TODO: add theme switcher and remove this prop. deal it with hook
    // const isLight = true;
    // const usedTheme: ThemeConfig = isLight ? light : dark;

    return (
        <div className="app">
            <ConfigProvider theme={ { token: light.token, components: { } } }>
                <Suspense fallback="">
                    {
                        isAuth
                            ? <AppContent />
                            : <LoginPage />
                    }
                </Suspense>
            </ConfigProvider>
        </div>
    );
});

export default App;
