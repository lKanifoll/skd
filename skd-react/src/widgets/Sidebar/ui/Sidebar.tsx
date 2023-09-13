import { useCallback } from 'react'
import { Drawer, DrawerHeader, Link, List, ListItem, ListItemIcon, ListItemText } from '@/shared/ui'
import { Divider, Box, useTheme } from '@mui/material'
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew'
import ArrowForwardIosIcon from '@mui/icons-material/ArrowForwardIos'
import { ReactComponent as Logo } from '@/shared/assets/login-icon_dark.svg'
import { buttonWrapper } from './Sidebar.style'
import { getSidebarItems } from '../model/selectors/getSidebarItems'

interface SidebarPropsType {
  isOpen: boolean
  setIsOpen: (flag: boolean) => void
}

export const Sidebar = (props: SidebarPropsType) => {
  const { isOpen, setIsOpen } = props
  const sidebarItems = getSidebarItems()
  const theme = useTheme()

  const handleDrawerClose = useCallback(() => {
    setIsOpen(!isOpen)
  }, [isOpen, setIsOpen])

  return (
    <Drawer variant="permanent" isOpen={isOpen}>
      <DrawerHeader>
        <Logo />
      </DrawerHeader>
      <Divider />
      <List>
        {sidebarItems.map(({ name, route, Icon }) => (
          <ListItem
            key={name}
            sx={{
              p: theme.spacing(1, 0),
            }}
          >
            <Link variant="button" underline="none" to={route}>
              <ListItemIcon>
                <Icon />
              </ListItemIcon>
              <ListItemText primary={name} hidden={isOpen} />
            </Link>
          </ListItem>
        ))}
      </List>
      <Box onClick={handleDrawerClose} sx={buttonWrapper}>
        {isOpen ? <ArrowBackIosNewIcon /> : <ArrowForwardIosIcon />}
      </Box>
    </Drawer>
  )
}
