import Box from '@mui/material/Box'
import CssBaseline from '@mui/material/CssBaseline'
import { useState } from 'react'
import { AppRoute } from '../AppRoute'
import { Header, Sidebar } from '@/widgets'
import { appContentStyle } from './AppContent.style'
import { useAuthStore } from '@/features/Auth/model/store/authStore'

export const AppContent = () => {
  const [isOpen, setIsOpen] = useState(true)
  const { content, layout, workspace } = appContentStyle
  const { logout } = useAuthStore()

  return (
    <Box sx={layout}>
      <CssBaseline />
      <Sidebar isOpen={isOpen} setIsOpen={setIsOpen} />
      <Box sx={workspace}>
        <Header isOpen={isOpen} onLogout={logout} />
        <Box component="main" sx={content}>
          <AppRoute />
        </Box>
      </Box>
    </Box>
  )
}
