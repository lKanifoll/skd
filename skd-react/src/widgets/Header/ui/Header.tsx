import { Toolbar, useTheme } from '@mui/material'
import { headerStyle } from './Header.style'
import { AppBar, Button } from '@/shared/ui'

interface HeaderPropsType {
  isOpen: boolean
  onLogout: () => void
}

export const Header = (props: HeaderPropsType) => {
  const { isOpen, onLogout } = props
  const theme = useTheme()

  return (
    <AppBar position="fixed" open={isOpen} sx={headerStyle}>
      <Toolbar sx={{ p: theme.spacing(0, 1) }}>
        <Button onClick={onLogout}>Logout</Button>
      </Toolbar>
    </AppBar>
  )
}
