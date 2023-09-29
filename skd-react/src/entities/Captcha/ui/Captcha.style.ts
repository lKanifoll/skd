import { Theme } from '@mui/material'

export const captchaWrapper = (theme: Theme) => ({
  display: 'flex',
  gap: theme.spacing(1),
  minHeight: theme.spacing(8),
  alignItems: 'center',
  justifyContent: 'center',
})
