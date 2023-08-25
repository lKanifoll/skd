import { Suspense, memo } from 'react';
import { ConfigProvider } from 'antd';
import { AppRoute } from './providers/route';
import { lightTheme } from './styles/theme/light';

import './styles/index.scss';

const App = memo(() => {

    return (
        <div className="app">
            <ConfigProvider theme={ { token: lightTheme } }>
                <Suspense fallback="">
                    <AppRoute />
                </Suspense>
            </ConfigProvider>
        </div>
    );
});

export default App;
