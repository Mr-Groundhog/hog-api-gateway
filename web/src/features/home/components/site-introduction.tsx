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
import type { JSX } from 'react'
import { useTranslation } from 'react-i18next'

import { SITE_NAME } from '@/lib/site-seo'

interface SiteIntroductionProps {
  compact?: boolean
}

export function SiteIntroduction(props: SiteIntroductionProps): JSX.Element {
  const { t } = useTranslation()

  return (
    <div>
      <h1
        className={
          props.compact
            ? 'text-2xl leading-tight font-bold tracking-tight sm:text-3xl'
            : 'text-[clamp(2.25rem,4.5vw,3.25rem)] leading-[1.15] font-bold tracking-tight'
        }
      >
        {SITE_NAME}
        <span className='text-primary mt-2 block'>
          {t('Public-benefit AI platform')}
        </span>
      </h1>
      <p className='text-muted-foreground/80 mt-5 max-w-xl text-base leading-relaxed md:text-[15px]'>
        {t(
          '{{siteName}} is a public-benefit platform for developers and AI enthusiasts, offering AI model APIs and online tools to help more people learn, explore, and use AI.',
          { siteName: SITE_NAME }
        )}
      </p>
    </div>
  )
}
