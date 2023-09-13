import { memo } from 'react'
import { ListProps, styled } from '@mui/material'
import { List as MuiList } from '@mui/material'

interface ListPropsType extends ListProps {}

const ListStyled = styled(MuiList)(({ theme }) => ({
  backgroundColor: theme.palette.secondary.light,
  flexGrow: 1,
}))

export const List = memo((props: ListPropsType) => {
  const { children, ...other } = props

  return <ListStyled {...other}>{children}</ListStyled>
})
