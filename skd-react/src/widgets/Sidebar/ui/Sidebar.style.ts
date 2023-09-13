import { Theme } from '@mui/material'

export const buttonWrapper = (theme: Theme) => ({
  bottom: 0,
  cursor: 'pointer',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  height: theme.spacing(5),
  display: 'flex',
  backgroundColor: theme.palette.secondary.light,
  '&:hover': { backgroundColor: '#c9eb9bd1' },
})
