import { styled, useTheme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import MuiAppBar, { AppBarProps as MuiAppBarProps } from '@mui/material/AppBar';
import List from '@mui/material/List';
import CssBaseline from '@mui/material/CssBaseline';
import Divider from '@mui/material/Divider';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import { useCallback, useState } from 'react';
import { AppRoute } from '../AppRoute';
import { ReactComponent as Logo } from '@/shared/assets/login-icon_dark.svg';
import { Toolbar } from '@mui/material';
import { Drawer, DrawerHeader } from '@/shared/ui';
import ArrowForwardIosIcon from '@mui/icons-material/ArrowForwardIos';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { NavLink, redirect } from 'react-router-dom';

interface AppBarProps extends MuiAppBarProps {
  open?: boolean;
}

const AppBar = styled(MuiAppBar, {
  shouldForwardProp: (prop) => prop !== 'open',
})<AppBarProps>(({ theme, open }) => ({
  zIndex: theme.zIndex.drawer - 1,
  transition: theme.transitions.create(['width', 'margin'], {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.leavingScreen,
  }),
  backgroundColor: '#DFF0E0',
  color: theme.palette.text.primary,
  minHeight: theme.spacing(8),
  position: 'relative',
  ...(open && {
    transition: theme.transitions.create(['width', 'margin'], {
      easing: theme.transitions.easing.sharp,
      duration: theme.transitions.duration.enteringScreen,
    }),
  }),
}));

export const AppContent = () => {
  const theme = useTheme();
  const [isOpen, setOpen] = useState(true);


  const handleDrawerClose = useCallback(() => {
    setOpen(prev => !prev);
  }, []);

  const onLogout = useCallback(() => {
    localStorage.removeItem('auth');
    return redirect('/login');
  }, []);

  return (
    <Box sx={ { display: 'flex', width: '100%' } }>
      <CssBaseline />
      <Drawer variant="permanent" isOpen={ isOpen }>
        <DrawerHeader>
          <Logo />
        </DrawerHeader>
        <Divider />
        <List sx={ { backgroundColor: theme.palette.secondary.light, flexGrow: 1 } }>
          { ['Employees', 'Visitors', 'Identifiers', 'Logs'].map((text, index) => (
            <ListItem key={ text } disablePadding sx={ { display: 'block' } }>
              <ListItemButton
                sx={ {
                  minHeight: 0,
                  justifyContent: isOpen ? 'initial' : 'center',
                  px: 1,
                } }
              >
                <ListItemIcon
                  sx={ {
                    width: 0,
                    mr: isOpen ? 1 : 'auto',
                    justifyContent: 'center',
                  } }
                >
                  { text[0] }
                </ListItemIcon>
                <ListItemText primary={ text } sx={ { opacity: isOpen ? 1 : 0,  } } />
              </ListItemButton>
            </ListItem>
          )) }
        </List>
        <Box onClick={ handleDrawerClose } sx={
          {
            bottom: 0,
            cursor: 'pointer',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            height: theme.spacing(5),
            display: 'flex',
            backgroundColor: theme.palette.secondary.light,
            '&:hover': { backgroundColor: '#c9eb9bd1' },
          } }
        >
          { isOpen
            ? <ArrowBackIosNewIcon />
            : <ArrowForwardIosIcon />
          }
        </Box>
      </Drawer>
      <Box sx={ { display: 'flex', flexDirection: 'column', width: '100%', flexGrow:1 } }>
        <AppBar position="fixed" open={ isOpen } sx={ { display: 'flex', alignItems: 'flex-end', justifyContent: 'center' } }>
          <Toolbar sx={ { p: theme.spacing(0, 1) } }>
            <NavLink to="/login" reloadDocument>Logout</NavLink>
          </Toolbar>
        </AppBar>
        <Box component="main" sx={ { flexGrow: 1, p: 3, position: 'relative', width: '100%' } }>
          <AppRoute />
        </Box>
      </Box>
    </Box>
  );
}
