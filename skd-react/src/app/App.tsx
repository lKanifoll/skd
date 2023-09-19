import { Suspense, memo, useState } from 'react'
import { AppContent } from './providers/route'
import { LoginPage } from '@/pages'
import { ThemeProvider } from '@mui/material'
import { theme } from '@/shared/consts/theme'
import { enableMapSet } from 'immer'

import './index.scss'

enableMapSet()

const App = memo(() => {
  const isAuth = localStorage.getItem('auth')
  const [isLogin, setIsLogin] = useState(Boolean(isAuth))

  return (
    <ThemeProvider theme={theme}>
      <div className="app">
        <Suspense fallback="">
          {isLogin ? <AppContent setIsLogin={setIsLogin} /> : <LoginPage setIsLogin={setIsLogin} />}
        </Suspense>
      </div>
    </ThemeProvider>
  )
})

export default App
