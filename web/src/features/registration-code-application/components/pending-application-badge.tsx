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
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { Badge } from '@/components/ui/badge'
import { formatNumber } from '@/lib/format'
import { toIntlLocale } from '@/i18n/languages'

import {
  getRegistrationApplications,
  registrationApplicationQueryKey,
} from '../api'

export function PendingApplicationBadge() {
  const { t, i18n } = useTranslation()
  const applications = useQuery({
    queryKey: [...registrationApplicationQueryKey, 'pending-count'],
    queryFn: ({ signal }) =>
      getRegistrationApplications(
        { p: 1, page_size: 1, status: 'pending' },
        signal
      ),
    meta: { errorToast: false },
  })
  const count = applications.data?.total ?? 0
  if (count <= 0) return null

  const label = t('Applications pending review: {{count}}', { count })
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)

  return (
    <Badge
      variant='destructive'
      className='bg-destructive text-destructive-foreground h-5 min-w-5 px-1.5 tabular-nums'
      aria-label={label}
      title={label}
    >
      {formatNumber(count, locale)}
    </Badge>
  )
}
