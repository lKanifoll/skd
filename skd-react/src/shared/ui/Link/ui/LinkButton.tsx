import { ButtonProps } from '@mui/material'
import { NavLink as ReactRouterLink, redirect } from 'react-router-dom'
import { Button } from '../../Button'
import { useCallback } from 'react'

interface LinkButtonPropsType extends ButtonProps {
  to?: string
}

export const LinkButton = (props: LinkButtonPropsType) => {
  const { to, ...other } = props
  const onClick = useCallback(() => {
    console.log(to)

    redirect(to || '#')
  }, [to])

  return <Button {...other} component={ReactRouterLink} onClick={onClick} />
}
