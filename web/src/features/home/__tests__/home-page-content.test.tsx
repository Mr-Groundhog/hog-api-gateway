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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, renderHook } from '@testing-library/react'
import { StrictMode, type ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { api } from '@/lib/api'

import {
  homePageContentQueryOptions,
  useHomePageContent,
} from '../hooks/use-home-page-content'

const apiClient = api as unknown as {
  get: (url: string) => Promise<{ data: unknown }>
}
let queryClient: QueryClient

function HomepageQueryProvider(props: { children: ReactNode }) {
  return (
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        {props.children}
      </QueryClientProvider>
    </StrictMode>
  )
}

beforeEach(() => {
  queryClient = new QueryClient()
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  queryClient.clear()
  vi.restoreAllMocks()
  localStorage.clear()
})

test('preloaded default homepage mounts ready and remounting does not restart loading or fetch again', async () => {
  localStorage.setItem('home_page_content', '<p>Old homepage</p>')
  const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
    data: { success: true, data: '' },
  })
  await queryClient.ensureQueryData(homePageContentQueryOptions)

  const first = renderHook(useHomePageContent, {
    wrapper: HomepageQueryProvider,
  })
  expect(first.result.current).toEqual({
    content: '',
    isLoaded: true,
    isUrl: false,
  })
  expect(localStorage.getItem('home_page_content')).toBeNull()
  first.unmount()

  const second = renderHook(useHomePageContent, {
    wrapper: HomepageQueryProvider,
  })
  expect(second.result.current).toEqual({
    content: '',
    isLoaded: true,
    isUrl: false,
  })
  expect(request).toHaveBeenCalledTimes(1)
})

test('preloaded custom homepage mounts with its URL and saves the latest content', async () => {
  const url = 'https://home.example.com/'
  vi.spyOn(apiClient, 'get').mockResolvedValue({
    data: { success: true, data: url },
  })
  await queryClient.ensureQueryData(homePageContentQueryOptions)

  const hook = renderHook(useHomePageContent, {
    wrapper: HomepageQueryProvider,
  })
  expect(hook.result.current).toEqual({
    content: url,
    isLoaded: true,
    isUrl: true,
  })
  expect(localStorage.getItem('home_page_content')).toBe(url)
})

test('failed initial request settles with saved content rather than restarting a loading screen', async () => {
  const cached = '<p>Saved homepage</p>'
  localStorage.setItem('home_page_content', cached)
  const request = vi
    .spyOn(apiClient, 'get')
    .mockRejectedValue(new Error('Network unavailable'))
  await queryClient.ensureQueryData(homePageContentQueryOptions)

  const hook = renderHook(useHomePageContent, {
    wrapper: HomepageQueryProvider,
  })
  expect(hook.result.current).toEqual({
    content: cached,
    isLoaded: true,
    isUrl: false,
  })
  expect(request).toHaveBeenCalledTimes(1)
})
