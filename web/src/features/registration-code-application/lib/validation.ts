/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import type { TFunction } from 'i18next'
import { z } from 'zod'

export const REGISTRATION_APPLICATION_PURPOSE_LIMIT = 500

export function registrationApplicationSchema(t: TFunction) {
  const max = REGISTRATION_APPLICATION_PURPOSE_LIMIT
  return z.object({
    email: z
      .string()
      .trim()
      .max(254, t('Enter a valid email address'))
      .pipe(z.email(t('Enter a valid email address'))),
    purpose: z
      .string()
      .trim()
      .min(1, t('Enter a reason for applying'))
      .refine(
        (value) => [...value].length <= max,
        t('Application reason must be {{max}} characters or fewer', { max })
      ),
  })
}

export function registrationApplicationLookupSchema(t: TFunction) {
  return z.object({
    lookupCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        /^[A-Z2-7]{26,64}$/,
        t('Enter the lookup code from your application')
      ),
  })
}
