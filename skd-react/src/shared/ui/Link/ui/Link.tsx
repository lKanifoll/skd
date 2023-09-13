import { LinkProps, Link as MuiLink, styled } from '@mui/material'
import { NavLink as ReactRouterLink } from 'react-router-dom'

interface LinkPropsType extends LinkProps {
  to?: string
}

const LinkStyled = styled(MuiLink)<LinkPropsType>(() => ({
  minHeight: 0,
  width: '100%',
  display: 'flex',
  alignItems: 'center',
}))

export const Link = (props: LinkPropsType) => {
  const { to, ...other } = props

  return <LinkStyled {...other} component={ReactRouterLink} to={to ?? '#'} />
}
