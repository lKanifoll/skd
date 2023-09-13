import { memo, useCallback } from 'react'
import { ReactComponent as Logo } from '@/shared/assets/login-icon.svg'
import { Container, Box, TextField } from '@mui/material'
import { loginPageStyle } from './LoginPage.style'
import { Navigate } from 'react-router-dom'
import { Button } from '@/shared/ui'
import { getRouteLogin } from '@/shared/consts/routes'

const LoginPage = memo(({ setIsLogin }: { setIsLogin?: (flag: boolean) => void }) => {
  const { button, footer, loginForm } = loginPageStyle

  const isAuth = Boolean(localStorage.getItem('auth'))

  const handleSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      localStorage.setItem('auth', JSON.stringify(data.get('email')))
      // console.log({
      //   email: data.get('email'),
      //   password: data.get('password'),
      // });
      setIsLogin?.(true)
    },
    [setIsLogin]
  )

  if (isAuth) {
    return <Navigate to={getRouteLogin()} replace />
  }

  return (
    <Container component="main" maxWidth="xs" sx={loginForm}>
      <Logo />
      <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: 1 }}>
        <TextField
          margin="normal"
          required
          fullWidth
          id="email"
          label="Username"
          name="email"
          variant="standard"
          autoFocus
        />
        <TextField
          margin="normal"
          required
          fullWidth
          name="password"
          label="Password"
          type="password"
          id="password"
          variant="standard"
          autoComplete="current-password"
        />
        <Button type="submit" fullWidth variant="contained" sx={button}>
          Sign In
        </Button>
      </Box>
      <Box sx={footer}>R-Soft ©, 2023</Box>
    </Container>
  )
})

export default LoginPage
