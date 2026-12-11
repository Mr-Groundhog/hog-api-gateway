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
import { useTranslation } from 'react-i18next'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApplicationReviewTable } from '@/features/registration-code-application/components/application-review-table'

import { RegistrationCodesDialogs } from './components/registration-codes-dialogs'
import { RegistrationCodesProvider } from './components/registration-codes-provider'
import { RegistrationCodesTable } from './components/registration-codes-table'

export function RegistrationCodes() {
  const { t } = useTranslation()
  return (
    <Tabs defaultValue='codes' className='h-full min-h-0'>
      <TabsList aria-label={t('Registration Codes')} variant='line'>
        <TabsTrigger value='codes'>{t('Registration Codes')}</TabsTrigger>
        <TabsTrigger value='applications'>{t('Review applications')}</TabsTrigger>
      </TabsList>
      <TabsContent value='codes' className='min-h-0 flex-1'>
        <RegistrationCodesProvider>
          <RegistrationCodesTable />
          <RegistrationCodesDialogs />
        </RegistrationCodesProvider>
      </TabsContent>
      <TabsContent value='applications' className='min-h-0 flex-1'>
        <ApplicationReviewTable />
      </TabsContent>
    </Tabs>
  )
}
