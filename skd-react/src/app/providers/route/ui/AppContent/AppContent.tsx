import Box from '@mui/material/Box'
import CssBaseline from '@mui/material/CssBaseline'
import { useCallback, useState } from 'react'
import { AppRoute } from '../AppRoute'
import { Header, Sidebar } from '@/widgets'
import { appContentStyle } from './AppContent.style'

export const AppContent = ({ setIsLogin }: { setIsLogin: (flag: boolean) => void }) => {
  const [isOpen, setIsOpen] = useState(true)
  const { content, layout, workspace } = appContentStyle

  const onLogout = useCallback(() => {
    localStorage.removeItem('auth')
    setIsLogin(false)
  }, [setIsLogin])

  return (
    <Box sx={layout}>
      <CssBaseline />
      <Sidebar isOpen={isOpen} setIsOpen={setIsOpen} />
      <Box sx={workspace}>
        <Header isOpen={isOpen} onLogout={onLogout} />
        <Box component="main" sx={content}>
          <AppRoute />
        </Box>
      </Box>
    </Box>
  )
}
