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
import { z } from 'zod'

import { dateToUnixTimestamp, getEndOfDay, getStartOfDay } from '@/lib/time'

import type { AIReviewAdminStatus, AIReviewVerdict } from '../api-ai-review'

export const AI_REVIEW_VERDICT_LABELS = {
  flagged: 'Flagged',
  safe: 'Safe',
  error: 'Review error',
} satisfies Record<AIReviewVerdict, string>

export const AI_REVIEW_STATUS_LABELS = {
  0: 'Pending review',
  1: 'Confirmed violation',
  2: 'Dismissed as false positive',
  3: 'No action needed',
} satisfies Record<AIReviewAdminStatus, string>

export const aiReviewDeleteSchema = z
  .object({
    verdict: z.enum(['all', 'flagged', 'safe', 'error']),
    adminStatus: z.enum(['all', '0', '1', '2', '3']),
    range: z
      .object({ start: z.date().nullable(), end: z.date().nullable() })
      .refine(({ start, end }) => {
        if (!start && !end) return true
        if (!start || !end) return false
        const startTime = dateToUnixTimestamp(getStartOfDay(start))
        return (
          startTime > 0 && startTime <= dateToUnixTimestamp(getEndOfDay(end))
        )
      }, 'Select a valid start and end date.'),
  })
  .refine(
    ({ verdict, adminStatus, range }) =>
      verdict !== 'all' ||
      adminStatus !== 'all' ||
      range.start !== null ||
      range.end !== null,
    'Select at least one deletion condition.'
  )

export type AIReviewDeleteForm = z.infer<typeof aiReviewDeleteSchema>
