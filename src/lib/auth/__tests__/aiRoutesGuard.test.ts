/**
 * Every AI route handler must go through requireAIAuth (not requireAuth), so a
 * user with has_ai_access = false is rejected with 403 before any session or LLM
 * work starts. Prisma, the LLM factory/tools, and the auth middleware are mocked.
 */
import { NextRequest, NextResponse } from 'next/server';

import { GET as listSessions, POST as createSession } from '../../../../app/api/ai/sessions/route';
import {
  DELETE as deleteSession,
  GET as getSession,
  PATCH as renameSession,
} from '../../../../app/api/ai/sessions/[id]/route';
import { POST as sendMessage } from '../../../../app/api/ai/sessions/[id]/messages/route';
import { GET as getAiConfig } from '../../../../app/api/ai/config/route';
import { prisma } from '@/lib/db/prisma';
import { requireAIAuth, requireAuth } from '@/lib/auth/middleware';

jest.mock('@/lib/db/prisma', () => ({
  prisma: {
    aiChatSession: { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn() },
    aiChatMessage: { createMany: jest.fn() },
  },
}));
jest.mock('@/lib/auth/middleware', () => ({ requireAuth: jest.fn(), requireAIAuth: jest.fn() }));
jest.mock('@/lib/ai/factory', () => ({ createLLMProvider: jest.fn(), getAvailableModels: jest.fn() }));
jest.mock('@/lib/ai/tools', () => ({ ANALYTICS_TOOLS: [], toolExecutor: jest.fn() }));
jest.mock('@/lib/ai/formatters', () => ({ buildSystemPrompt: jest.fn(), formatIncomeExpenseReport: jest.fn() }));

const auth = jest.mocked(requireAIAuth);
const plainAuth = jest.mocked(requireAuth);
const denied = NextResponse.json(
  { success: false, error: { code: 'AI_ACCESS_DENIED', message: 'AI access is disabled' } },
  { status: 403 },
);

const url = 'http://localhost/api/ai';
const sessionParams = () => ({ params: Promise.resolve({ id: 'session-1' }) });
const jsonRequest = (path: string) =>
  new NextRequest(`${url}${path}`, {
    method: 'POST',
    body: JSON.stringify({ context_snapshot: {}, title: 't', content: 'hi' }),
  });

beforeEach(() => {
  jest.resetAllMocks();
  auth.mockResolvedValue({ error: denied });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test.each([
  ['GET /api/ai/sessions', () => listSessions(new NextRequest(`${url}/sessions`))],
  ['POST /api/ai/sessions', () => createSession(jsonRequest('/sessions'))],
  ['GET /api/ai/sessions/[id]', () => getSession(new NextRequest(`${url}/sessions/session-1`), sessionParams())],
  ['PATCH /api/ai/sessions/[id]', () => renameSession(jsonRequest('/sessions/session-1'), sessionParams())],
  ['DELETE /api/ai/sessions/[id]', () => deleteSession(new NextRequest(`${url}/sessions/session-1`, { method: 'DELETE' }), sessionParams())],
  ['POST /api/ai/sessions/[id]/messages', () => sendMessage(jsonRequest('/sessions/session-1/messages'), sessionParams())],
  ['GET /api/ai/config', () => getAiConfig(new NextRequest(`${url}/config`))],
])('%s is rejected with 403 when AI access is disabled', async (_name, run) => {
  const response = await run();

  expect(response.status).toBe(403);
  expect(auth).toHaveBeenCalledTimes(1);
  expect(plainAuth).not.toHaveBeenCalled();
  expect(prisma.aiChatSession.findMany).not.toHaveBeenCalled();
  expect(prisma.aiChatSession.findFirst).not.toHaveBeenCalled();
  expect(prisma.aiChatSession.create).not.toHaveBeenCalled();
});

test('requireAuth alone does not grant access to an AI route', async () => {
  auth.mockResolvedValue({ error: denied });
  plainAuth.mockResolvedValue({
    user: { user_id: 'user-1', email: 'u@example.com', username: 'u', full_name: null, timezone: 'UTC', has_ai_access: false },
  });

  const response = await getAiConfig(new NextRequest(`${url}/config`));

  expect(response.status).toBe(403);
});
