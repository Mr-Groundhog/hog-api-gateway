import { createFileRoute } from '@tanstack/react-router'

import { StarPinball } from '@/features/star-pinball'

export const Route = createFileRoute('/_authenticated/star-pinball/')({
  component: StarPinball,
})
