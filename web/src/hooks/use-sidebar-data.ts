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
import {
  Activity,
  Box,
  ClipboardList,
  CreditCard,
  FileText,
  FlaskConical,
  Gamepad2,
  Gift,
  Handshake,
  ImagePlus,
  Inbox,
  Key,
  LayoutDashboard,
  LifeBuoy,
  ListOrdered,
  ListTodo,
  MessageSquare,
  Network,
  PlugZap,
  Radio,
  ServerCog,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  User,
  Users,
  Wallet,
  Workflow,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { SidebarBadges, SidebarData } from '@/components/layout/types'
import { useCooperationAdminPendingCount } from '@/features/cooperation/hooks/use-cooperation-admin-stats'
import { useTicketAdminPendingCount } from '@/features/tickets/hooks/use-ticket-admin-stats'
import { useTicketUnread } from '@/features/tickets/hooks/use-ticket-unread'
import { ROLE } from '@/lib/roles'

/**
 * Root navigation groups for the application sidebar.
 *
 * These are shown when the URL does not match any nested sidebar view
 * registered in `layout/lib/sidebar-view-registry.ts`.
 */
export function useSidebarData(badges: SidebarBadges = {}): SidebarData {
  const { t } = useTranslation()
  // 两个红点数据源各自带 enabled 守卫，未登录 / 无权限时不发请求；
  // 与 useSidebarConfig 的模块开关叠加，模块被关闭时条目整体隐藏
  const ticketUnread = useTicketUnread()
  const ticketPending = useTicketAdminPendingCount()
  const cooperationPending = useCooperationAdminPendingCount()

  return {
    navGroups: [
      {
        id: 'chat',
        title: t('Chat'),
        items: [
          {
            title: t('Playground'),
            url: '/playground',
            icon: FlaskConical,
          },
          {
            title: t('Image Studio'),
            url: '/image-studio',
            icon: ImagePlus,
          },
          {
            title: t('Chat'),
            icon: MessageSquare,
            type: 'chat-presets',
          },
        ],
      },
      {
        id: 'general',
        title: t('General'),
        items: [
          {
            title: t('Overview'),
            url: '/dashboard/overview',
            icon: Activity,
          },
          {
            title: t('Dashboard'),
            url: '/dashboard/models',
            icon: LayoutDashboard,
          },
          {
            title: t('API Keys'),
            url: '/keys',
            icon: Key,
          },
          {
            title: t('Usage Logs'),
            url: '/usage-logs/common',
            icon: FileText,
          },
          {
            title: t('Audit Logs'),
            url: '/usage-logs/audit',
            icon: ClipboardList,
          },
          {
            title: t('Task Logs'),
            url: '/usage-logs/task',
            activeUrls: ['/usage-logs/drawing'],
            configUrls: ['/usage-logs/drawing', '/usage-logs/task'],
            icon: ListTodo,
          },
        ],
      },
      {
        id: 'personal',
        title: t('Personal'),
        items: [
          {
            title: t('Wallet'),
            url: '/wallet',
            icon: Wallet,
          },
          {
            title: t('Profile'),
            url: '/profile',
            icon: User,
          },
          {
            title: t('Security & Access'),
            url: '/security',
            icon: ShieldCheck,
          },
          {
            title: t('Ticket Feedback'),
            url: '/tickets',
            icon: LifeBuoy,
            badge: ticketUnread > 0 ? String(ticketUnread) : undefined,
            badgeTone: 'danger',
          },
          {
            title: t('Welfare Airdrop'),
            url: '/welfare-airdrop',
            icon: Gift,
            badge: t('Limited time'),
            badgeTone: 'attention',
          },
          {
            title: t('Game Center'),
            url: '/game-center',
            activeUrls: ['/midnight-heist', '/vault-dive', '/star-pinball'],
            icon: Gamepad2,
          },
          {
            title: t('Cooperation & Promotion'),
            url: '/cooperation',
            icon: Handshake,
          },
        ],
      },
      {
        id: 'admin',
        title: t('Admin'),
        items: [
          {
            title: t('Channels'),
            url: '/channels',
            icon: Radio,
          },
          {
            title: t('Proxy Pool'),
            url: '/proxy-pool',
            icon: Network,
          },
          {
            title: t('Models'),
            url: '/models/metadata',
            icon: Box,
          },
          {
            title: t('Users'),
            url: '/users',
            icon: Users,
          },
          {
            title: t('Redemption Codes'),
            url: '/redemption-codes',
            icon: Ticket,
          },
          {
            title: t('Ticket Management'),
            url: '/ticket-management',
            icon: Inbox,
            badge: ticketPending > 0 ? String(ticketPending) : undefined,
            badgeTone: 'danger',
          },
          {
            title: t('Cooperation & Promotion'),
            url: '/cooperation-management',
            icon: Handshake,
            badge:
              cooperationPending > 0 ? String(cooperationPending) : undefined,
            badgeTone: 'danger',
          },
          {
            title: t('Risk Control Center'),
            url: '/sensitive-word-violations',
            icon: ShieldAlert,
          },
          {
            title: t('User Rankings'),
            url: '/user-ranking',
            icon: ListOrdered,
          },
          {
            title: t('Subscriptions'),
            url: '/subscriptions',
            icon: CreditCard,
          },
          {
            title: t('System Info'),
            url: '/system-info',
            icon: ServerCog,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('Plugins'),
            url: '/task-plugins',
            icon: PlugZap,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('Request processing'),
            url: '/request-processing',
            icon: Workflow,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('System Settings'),
            url: '/system-settings/site',
            activeUrls: ['/system-settings'],
            icon: Settings,
            requiredRole: ROLE.SUPER_ADMIN,
            // Model pricing lives in System Settings.
            badge: badges.modelPricing,
          },
        ],
      },
    ],
  }
}
