/**
 * Session/message shapes used by the AI chat panel and its co-located render
 * modules. Moved verbatim from `src/components/analytics/AIChatPanel.tsx`.
 */

import type { ContextSnapshot } from '@/lib/ai/types';

export interface Message {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  created_at?: string;
}

export interface Session {
  id: string;
  title: string | null;
  context_snapshot: ContextSnapshot;
  created_at: string;
  _count?: { messages: number };
}

export interface ProviderOption {
  id: string;
  name: string;
  models: string[];
}

export interface AIConfig {
  defaultProvider: string;
  providers: ProviderOption[];
}
