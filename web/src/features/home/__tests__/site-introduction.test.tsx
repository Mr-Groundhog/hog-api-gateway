import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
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
import { act, render, screen } from '@testing-library/react'
import i18n from 'i18next'
import { afterEach, beforeEach, expect, test } from 'vitest'

import en from '@/i18n/locales/en.json'
import zh from '@/i18n/locales/zh.json'

import { HomeLoading } from '../components/home-loading'
import { SiteIntroduction } from '../components/site-introduction'

let previousLanguage: string

beforeEach(async () => {
  previousLanguage = i18n.language
  i18n.addResourceBundle('en', 'translation', en.translation, true, true)
  i18n.addResourceBundle('zhCN', 'translation', zh.translation, true, true)
  await i18n.changeLanguage('zhCN')
})

afterEach(async () => {
  await act(async () => {
    await i18n.changeLanguage(previousLanguage)
  })
})

test('homepage introduction shows the brand and public-benefit purpose and responds to language changes', async () => {
  render(<SiteIntroduction />)

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    '一梦五千年'
  )
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'AI 公益站'
  )
  expect(screen.getByText(/是面向开发者与 AI 爱好者的公益站/)).toBeVisible()

  await act(async () => {
    await i18n.changeLanguage('en')
  })

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Public-benefit AI platform'
  )
  expect(
    screen.getByText(/is a public-benefit platform for developers/)
  ).toBeVisible()
})

test('compact introduction used by custom homepages keeps the same visible brand and description', () => {
  render(<SiteIntroduction compact />)

  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    '一梦五千年'
  )
  expect(screen.getByText(/提供大模型 API 接入与在线工具/)).toBeVisible()
})

test('loading view announces its status and keeps public navigation available', async () => {
  const router = createRouter({
    routeTree: createRootRoute({ component: HomeLoading }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(<RouterProvider router={router} />)

  expect(await screen.findByRole('status')).toHaveTextContent(
    i18n.t('Loading...')
  )
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    '一梦五千年'
  )
  expect(screen.getByRole('link', { name: i18n.t('About') })).toHaveAttribute(
    'href',
    '/about'
  )
  expect(
    screen.getByRole('link', { name: i18n.t('View Pricing') })
  ).toHaveAttribute('href', '/pricing')
})
