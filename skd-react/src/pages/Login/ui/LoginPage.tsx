import { memo, useEffect } from 'react'
import Cookies from 'js-cookie'
import { ReactComponent as Logo } from '@/shared/assets/login-icon.svg'
import { Container, Box } from '@mui/material'
import { loginPageStyle } from './LoginPage.style'
import { useNavigate } from 'react-router-dom'
import { getRouteMain } from '@/shared/consts/routes'
import { Auth } from '@/features'

const LoginPage = memo(() => {
  const { footer, loginForm } = loginPageStyle
  const navigate = useNavigate()

  useEffect(() => {
    if (Cookies.get('token')) {
      navigate(getRouteMain())
    }
  }, [navigate])

  return (
    <Container component="main" maxWidth="xs" sx={loginForm}>
      <Logo />
      <Auth />
      <Box sx={footer}>R-Soft ©, 2023</Box>
    </Container>
  )
})

export default LoginPage
