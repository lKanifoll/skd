import { memo, useCallback, useMemo } from 'react'
import Cookies from 'js-cookie'
import { Box, CircularProgress } from '@mui/material'
import AutorenewIcon from '@mui/icons-material/Autorenew'
import { useFetch } from '@/shared/hooks/reactQuery'
import { captchaWrapper } from './Captcha.style'
import { TextFieldController } from '@/shared/ui'

type CaptchaType = {
  captcha: string
  token: string
}

export const Captcha = memo(() => {
  const { data, isLoading, isError, refetch, isSuccess } = useFetch<CaptchaType>(
    `${__API__}/api/captcha`,
    {},
    {
      refetchInterval: 50000,
      refetchIntervalInBackground: true,
      refetchOnMount: true,
      refetchOnWindowFocus: false,
      retry: false,
    }
  )
  const decodedCaptcha = data ? atob(data.captcha) : ''

  if (data) {
    Cookies.set('captchaToken', data.token)
  }

  const onRefetch = useCallback(() => refetch(), [refetch])

  const captchaText = useMemo(() => {
    if (isLoading) {
      return <CircularProgress />
    }

    if (isError) {
      return 'Cannot load captcha'
    }

    return (
      <>
        <div dangerouslySetInnerHTML={{ __html: decodedCaptcha }} />
        <AutorenewIcon onClick={onRefetch} />
      </>
    )
  }, [decodedCaptcha, isError, isLoading, onRefetch])

  return (
    <Box gap={8} width="100%">
      <Box sx={captchaWrapper}>{captchaText}</Box>
      {isSuccess && (
        <TextFieldController
          margin="normal"
          required
          fullWidth
          id="captcha"
          label="Code from captcha"
          name="captcha"
          variant="standard"
          autoFocus
          sx={(theme) => ({ height: theme.spacing(8) })}
        />
      )}
    </Box>
  )
})
