/**
 * Context helpers for the AI chat panel.
 *
 * Extracted verbatim from `src/components/analytics/AIChatPanel.tsx`.
 * `contextKey` identifies the filter state a chat session was started from
 * (used to detect that the filters changed), `contextLabel` is the text shown
 * under the session list.
 */

import type { ContextSnapshot } from '@/lib/ai/types';

export function contextKey(ctx: ContextSnapshot): string {
  return JSON.stringify({
    tab: ctx.activeTab,
    start: ctx.startDate,
    end: ctx.endDate,
    cats: [...(ctx.categoryIds ?? [])].sort(),
    accs: [...(ctx.accountIds ?? [])].sort(),
    curs: [...(ctx.currencies ?? [])].sort(),
  });
}

export function contextLabel(ctx: ContextSnapshot): string {
  const parts = [ctx.periodLabel];
  if (ctx.categoryIds?.length) parts.push(`${ctx.categoryIds.length} kategori`);
  if (ctx.accountIds?.length) parts.push(`${ctx.accountIds.length} akun`);
  return parts.join(' · ');
}
