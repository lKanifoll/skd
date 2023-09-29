import { Suspense, lazy, memo, useEffect, useState } from 'react'
import Cookies from 'js-cookie'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { enableMapSet } from 'immer'
import { AppContent } from './providers/route'
import { LoginPage } from '@/pages'
import { ThemeProvider } from '@mui/material'
import { theme } from '@/shared/consts/theme'
import { useAuthStore } from '@/features/Auth/model/store/authStore'

import './index.scss'

enableMapSet()

const ReactQueryDevtoolsProduction = lazy(() =>
  import('@tanstack/react-query-devtools/production').then((d) => ({
    default: d.ReactQueryDevtools,
  }))
)

const App = memo(() => {
  const [showDevtools, setShowDevtools] = useState(false)
  const { isAuth, setIsAuth } = useAuthStore()

  useEffect(() => {
    if (Cookies.get('token')) {
      setIsAuth(true)
    }
  })

  useEffect(() => {
    // @ts-ignore
    window.toggleDevtools = () => setShowDevtools((old) => !old)
  }, [])

  return (
    <ThemeProvider theme={theme}>
      <div className="app">
        <Suspense fallback="">{isAuth ? <AppContent /> : <LoginPage />}</Suspense>
      </div>
      <ReactQueryDevtools initialIsOpen />
      {showDevtools && (
        <Suspense fallback={null}>
          <ReactQueryDevtoolsProduction />
        </Suspense>
      )}
    </ThemeProvider>
  )
})

export default App
