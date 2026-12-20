const { z } = require('./common');

const loginSchema = z.object({
  email: z.string({ error: 'Email is required' }).trim().toLowerCase().email('Invalid email'),
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required').max(200),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string({ error: 'Current password is required' }).min(1, 'Current password is required'),
    newPassword: z
      .string({ error: 'New password is required' })
      .min(8, 'New password must be at least 8 characters')
      .max(128)
      .regex(/[A-Za-z]/, 'New password must contain a letter')
      .regex(/[0-9]/, 'New password must contain a number'),
  })
  .refine((d) => d.currentPassword !== d.newPassword, {
    message: 'New password must differ from the current one',
    path: ['newPassword'],
  });

module.exports = { loginSchema, changePasswordSchema };
