import { memo, useCallback, useState } from 'react'
import Cookies from 'js-cookie'
import { Button, TextFieldController } from '@/shared/ui'
import { Box, Typography } from '@mui/material'
import { AxiosError } from 'axios'
import { zodResolver } from '@hookform/resolvers/zod'
import { useAuthStore } from '../model/store/authStore'
import { getTokenByPassword } from '../model/services/authServices'
import { Captcha } from '@/entities/Captcha/ui/Captcha'
import { FormProvider, useForm } from 'react-hook-form'
import { AuthFormData } from '../model/types/auth'
import { AuthSchema } from '../model/schema/auth.schema'

export const Auth = memo(() => {
  const methods = useForm<AuthFormData>({
    mode: 'onChange',
    defaultValues: {
      login: '',
      password: '',
      captcha: '',
    },
    resolver: zodResolver(AuthSchema),
  })
  const {
    handleSubmit,
    formState: { isValid, errors },
  } = methods
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const { login } = useAuthStore()

  console.log(isValid)

  const onSubmit = useCallback(
    async (data: AuthFormData) => {
      setIsLoading(true)
      const captchaToken = Cookies.get('captchaToken') || ''
      const authProps = {
        login: data.login,
        password: data.password,
        captcha_solve: data.captcha,
        captcha_token: captchaToken,
      }

      Cookies.remove('captchaToken')
      try {
        const resp = await getTokenByPassword(authProps)
        if (resp.data.token) {
          login(resp.data.token, resp.data.user.exp)
        } else {
          console.log('has no data')
        }
      } catch (e) {
        switch ((e as AxiosError)?.response?.status) {
          case 400: {
            setError('Wrong login or password')
            break
          }
          case 406: {
            setError('Wrong captcha')
            break
          }
          default:
            setError('Something went wrong')
        }
      } finally {
        setIsLoading(false)
      }
    },
    [login]
  )

  return (
    <FormProvider {...methods}>
      <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate mt={8} width={'100%'}>
        <TextFieldController
          margin="none"
          required
          fullWidth
          id="login"
          label="Login"
          name="login"
          variant="standard"
          autoFocus
          sx={(theme) => ({ height: theme.spacing(8) })}
        />
        <TextFieldController
          margin="normal"
          required
          fullWidth
          name="password"
          label="Password"
          type="password"
          id="password"
          variant="standard"
          autoComplete="current-password"
          sx={(theme) => ({ height: theme.spacing(8) })}
        />
        <Captcha />
        {!!error && (
          <Typography
            component="div"
            color={(theme) => theme.palette.error.main}
            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            {error}
          </Typography>
        )}
        <Button
          type="submit"
          fullWidth
          variant="contained"
          disabled={isLoading || !isValid}
          sx={{ mt: 3, mb: 2 }}
        >
          Sign In
        </Button>
      </Box>
    </FormProvider>
  )
})
