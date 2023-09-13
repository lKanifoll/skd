import { memo } from 'react'
import {
  ListItemProps,
  ListItemIconProps,
  ListItemTextProps,
  ListItemText as MuiListItemText,
  ListItemIcon as MuiListItemIcon,
  ListItem as MuiListItem,
  styled,
} from '@mui/material'

interface ListItemPropsType extends ListItemProps {}
interface ListItemIconPropsType extends ListItemIconProps {}
interface ListItemTextPropsType extends ListItemTextProps {
  hidden?: boolean
}

const ListItemStyled = styled(MuiListItem)<ListItemPropsType>(({ theme }) => ({
  p: theme.spacing(1, 0),
  transition: theme.transitions.create(['background-color', 'box-shadow'], {
    duration: 250,
  }),
  '&: hover': {
    backgroundColor: theme.palette.background.default,
    boxShadow: theme.shadows[3],
  },
}))

const ListItemIconStyled = styled(MuiListItemIcon)<ListItemIconPropsType>(() => ({
  width: 0,
  justifyContent: 'center',
}))

const ListItemTextStyled = styled(MuiListItemText, {
  shouldForwardProp: (prop) => prop !== 'hidden',
})<ListItemTextPropsType>(({ theme, hidden }) => ({
  opacity: hidden ? 1 : 0,
  display: 'flex',
  alignItems: 'flex-start',
  color: theme.palette.text.primary,
}))

const ListItem = memo((props: ListItemPropsType) => {
  return <ListItemStyled {...props} />
})

const ListItemIcon = memo((props: ListItemIconPropsType) => {
  const { children, ...other } = props

  return <ListItemIconStyled {...other}>{children}</ListItemIconStyled>
})

const ListItemText = memo((props: ListItemTextPropsType) => {
  return <ListItemTextStyled {...props} />
})

export { ListItem, ListItemIcon, ListItemText }
