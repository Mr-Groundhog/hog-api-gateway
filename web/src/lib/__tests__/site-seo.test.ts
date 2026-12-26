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
import i18n from 'i18next'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import en from '@/i18n/locales/en.json'
import zh from '@/i18n/locales/zh.json'

import { updateSiteMetadata } from '../site-seo'

let previousHead: string
let previousLanguage: string
let previousHTMLLanguage: string

beforeEach(async () => {
  previousHead = document.head.innerHTML
  previousLanguage = i18n.language
  previousHTMLLanguage = document.documentElement.lang
  document.head.innerHTML =
    '<meta name="site-url" content="https://ai.example.com/">'
  i18n.addResourceBundle('en', 'translation', en.translation, true, true)
  i18n.addResourceBundle('zhCN', 'translation', zh.translation, true, true)
  await i18n.changeLanguage('zhCN')
})

afterEach(async () => {
  document.head.innerHTML = previousHead
  document.documentElement.lang = previousHTMLLanguage
  await i18n.changeLanguage(previousLanguage)
})

describe('public homepage metadata', () => {
  test('Chinese homepage has the site brand, public-benefit description and configured canonical URL', () => {
    updateSiteMetadata('/')

    expect(document.title).toBe('一梦五千年 - AI 公益站')
    expect(document.documentElement.lang).toBe('zh-CN')
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute(
      'content',
      '一梦五千年是面向开发者与 AI 爱好者的公益站，提供大模型 API 接入与在线工具，帮助更多人学习、探索和使用 AI。'
    )
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://ai.example.com/'
    )
    expect(
      JSON.parse(
        document.querySelector('#site-structured-data')?.textContent || '{}'
      )
    ).toMatchObject({
      '@type': 'WebSite',
      name: '一梦五千年',
      url: 'https://ai.example.com/',
      inLanguage: 'zh-CN',
    })
  })

  test('navigating away from home removes its canonical and returning restores indexable metadata', () => {
    updateSiteMetadata('/')
    updateSiteMetadata('/sign-in')

    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, follow'
    )
    expect(document.querySelector('link[rel="canonical"]')).toBeNull()
    expect(document.querySelector('meta[property="og:url"]')).toBeNull()
    expect(document.querySelector('#site-structured-data')).toBeNull()

    updateSiteMetadata('/')
    updateSiteMetadata('/')

    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow'
    )
    expect(document.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
    expect(document.querySelectorAll('meta[name="description"]')).toHaveLength(
      1
    )
    expect(document.querySelectorAll('#site-structured-data')).toHaveLength(1)
  })

  test('switching to English updates the description and language while keeping the brand', async () => {
    updateSiteMetadata('/')
    await i18n.changeLanguage('en')
    updateSiteMetadata('/')

    expect(document.title).toBe('一梦五千年 - Public-benefit AI platform')
    expect(document.documentElement.lang).toBe('en')
    expect(
      document
        .querySelector('meta[name="description"]')
        ?.getAttribute('content')
    ).toContain('一梦五千年 is a public-benefit platform')
    expect(
      JSON.parse(
        document.querySelector('#site-structured-data')?.textContent || '{}'
      ).inLanguage
    ).toBe('en')
  })

  test('missing public Site URL omits canonical and structured data rather than using the current host', () => {
    updateSiteMetadata('/')
    document.querySelector('meta[name="site-url"]')?.remove()
    updateSiteMetadata('/')

    expect(document.querySelector('link[rel="canonical"]')).toBeNull()
    expect(document.querySelector('meta[property="og:url"]')).toBeNull()
    expect(document.querySelector('#site-structured-data')).toBeNull()
    expect(document.title).toBe('一梦五千年 - AI 公益站')
  })
})
