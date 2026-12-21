import { z } from 'zod'
import { isValidEmail } from './contact'

export const inquirySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Please enter your name.')
      .max(100, 'Name must be 100 characters or fewer.'),
    email: z
      .string()
      .trim()
      .max(254, 'That email address is too long.')
      .refine((value) => value === '' || isValidEmail(value), 'Please enter a valid email address.')
      .optional()
      .default(''),
    phone: z.string().trim().max(30, 'That phone number is too long.').optional().default(''),
    message: z
      .string()
      .trim()
      .min(1, 'Please enter a message.')
      .max(2000, 'Message must be 2000 characters or fewer.'),
    // Honeypot: real users never see or fill this field.
    website: z.string().optional().default(''),
    // Consent is only checked at submit time and is not stored in the database.
    consent: z.boolean().refine((value) => value, {
      message: 'Please agree to the Privacy Notice before sending your inquiry.',
    }),
  })
  .superRefine((data, ctx) => {
    if (!data.email && !data.phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Please include an email or phone number so the agent can reply.',
        path: ['email'],
      })
    }
  })

export type InquiryFormInput = z.input<typeof inquirySchema>
export type InquiryFormValues = z.output<typeof inquirySchema>

export function inquiryDefaults(title: string): InquiryFormInput {
  return {
    name: '',
    email: '',
    phone: '',
    message: `Hi, I'm interested in ${title}.`,
    website: '',
    consent: false,
  }
}
