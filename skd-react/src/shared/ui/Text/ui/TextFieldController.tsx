import TextField, { TextFieldProps } from '@mui/material/TextField'
import { ReactNode, useMemo } from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import { Typography } from '../../Typography'

type TextProps = TextFieldProps & {
  name: string
}

export const TextFieldController = (props: TextProps) => {
  const { name, ...other } = props
  const {
    control,
    formState: { errors },
  } = useFormContext()

  const errorMessage = errors[name]?.message as string

  const helperText: ReactNode = useMemo(() => {
    return errorMessage ? (
      <Typography variant="caption" sx={(theme) => ({ color: theme.palette.error.main })}>
        {errorMessage}
      </Typography>
    ) : null
  }, [errorMessage])

  return (
    <Controller
      name={name}
      control={control}
      render={({ field: { value, onChange } }) => (
        <TextField
          value={value}
          onChange={onChange}
          error={!!errors[name]}
          helperText={helperText}
          {...other}
        />
      )}
    />
  )
}
