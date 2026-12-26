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
import { Link } from '@tanstack/react-router'
import type { JSX } from 'react'
import { useTranslation } from 'react-i18next'

import { LoadingState } from '@/components/loading-state'

import { SiteIntroduction } from './site-introduction'

/** The branded loading view shares its critical styles with the initial HTML. */
export function HomeLoading(): JSX.Element {
  const { t } = useTranslation()

  return (
    <main className='site-loading'>
      <div className='site-loading__content'>
        <div className='site-loading__emblem' aria-hidden='true'>
          <span className='site-loading__orbit' />
          <span className='site-loading__orbit site-loading__orbit--inner' />
          <span className='site-loading__spark site-loading__spark--first' />
          <span className='site-loading__spark site-loading__spark--second' />
          <span className='site-loading__mark'>梦</span>
        </div>
        <div className='site-loading__copy'>
          <SiteIntroduction compact />
        </div>
        <div className='site-loading__progress' aria-hidden='true' />
        <div className='site-loading__status' role='status'>
          <LoadingState inline message={t('Loading...')} size='sm' />
        </div>
        <div className='site-loading__links'>
          <Link className='site-loading__link' to='/about'>
            {t('About')}
          </Link>
          <Link className='site-loading__link' to='/pricing'>
            {t('View Pricing')}
          </Link>
        </div>
      </div>
    </main>
  )
}
