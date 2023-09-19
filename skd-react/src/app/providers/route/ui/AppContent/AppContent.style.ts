import { Theme } from '@mui/material'

export const appContentStyle = {
  layout: () => ({
    display: 'flex',
    width: '100%',
  }),
  workspace: () => ({
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    flexGrow: 1,
  }),
  content: (theme: Theme) => ({
    position: 'relative',
    flexGrow: 1,
    p: theme.spacing(1, 0, 0, 0),
    width: '100%',
  }),
}
