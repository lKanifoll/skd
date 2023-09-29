import { ReactElement, forwardRef } from 'react'
import {
  Typography as MuiTypography,
  TypographyProps as MuiTypographyProps,
  Theme,
} from '@mui/material'

type TypographyProps = MuiTypographyProps & {
  fontFamily?: string
  fontWeight?: number | 'normal' | 'bold' | 'bolder' | 'lighter'
  textColor?: string
}

export const Typography = forwardRef<HTMLDivElement, TypographyProps>(
  (props, ref): ReactElement => {
    const { fontFamily, fontWeight, textColor, ...other } = props

    return (
      <MuiTypography
        {...other}
        ref={ref}
        sx={(theme: Theme) => ({
          position: 'relative',
          fontFamily: fontFamily || theme.typography.fontFamily,
          fontWeight: fontWeight,
          color: textColor,
        })}
      />
    )
  }
)
