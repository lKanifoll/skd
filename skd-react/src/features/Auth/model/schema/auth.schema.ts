import { z } from 'zod'

export const AuthSchema = z.object({
  login: z
    .string({ required_error: 'Required' })
    .min(1, { message: 'Must be 1 or more characters long' }),
  password: z
    .string({ required_error: 'Required' })
    .min(8, { message: 'Must be 8 or more characters long' }),
  captcha: z
    .string({ required_error: 'Required' })
    .min(6, { message: 'Must be 6 characters long' })
    .max(6, { message: 'Must be 6 characters long' }),
})
