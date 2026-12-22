'use client';

/**
 * AIChatPanel
 *
 * Floating chat widget fixed at bottom-right of the viewport.
 * - FAB button (✨) opens/closes the chat panel
 * - Panel floats above the FAB, fixed positioned, does not affect page layout
 * - All session/context logic unchanged
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { Spinner, Form } from 'react-bootstrap';
import Swal from 'sweetalert2';
import { FaMinimize, FaMaximize, FaClockRotateLeft, FaXmark } from 'react-icons/fa6';
import type { ContextSnapshot } from '@/lib/ai/types';
import { contextKey, contextLabel } from '@/lib/ai/chatContext';
import { apiClient } from '@/services/api';
import { authFetch } from '@/services/authTransport';
import { logError } from '@/lib/logger';
import type { AIConfig, Message, Session } from './ai-chat/types';
import { renderChatMessages } from './ai-chat/ChatMessages';
import { renderProviderModelSelector } from './ai-chat/ProviderModelSelector';
import { renderSessionDropdown } from './ai-chat/SessionDropdown';
import { renderSessionSidebar } from './ai-chat/SessionSidebar';

// ─── Types ────────────────────────────────────────────────────────────────────

interface AIChatPanelProps {
  context: ContextSnapshot;
  onRestoreContext: (snapshot: ContextSnapshot) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AIChatPanel({ context, onRestoreContext }: AIChatPanelProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showSessionList, setShowSessionList] = useState(false);

  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentSession, setCurrentSession] = useState<Session | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);

  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState('Sedang berpikir...');
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  // AI provider/model settings
  const [aiConfig, setAiConfig] = useState<AIConfig | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<string>('');
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [modelSearch, setModelSearch] = useState('');
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Restore provider/model from localStorage
  useEffect(() => {
    const savedProv = localStorage.getItem('ai_provider');
    const savedModel = localStorage.getItem('ai_model');
    if (savedProv) setSelectedProvider(savedProv);
    if (savedModel) setSelectedModel(savedModel);
  }, []);

  // Save to localStorage when changed
  useEffect(() => {
    if (selectedProvider) localStorage.setItem('ai_provider', selectedProvider);
  }, [selectedProvider]);

  useEffect(() => {
    if (selectedModel) localStorage.setItem('ai_model', selectedModel);
  }, [selectedModel]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowModelDropdown(false);
      }
      if (!(event.target as HTMLElement).closest('.session-menu-btn') && !(event.target as HTMLElement).closest('.session-menu-dropdown')) {
        setMenuOpenId(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const sessionContextKeyRef = useRef<string | null>(null);
  const contextChanged =
    !!currentSession &&
    sessionContextKeyRef.current !== null &&
    sessionContextKeyRef.current !== contextKey(context);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia('(max-width: 768px)');
    setIsMobile(mql.matches);
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (textareaRef.current) {
      if (input === '') {
        textareaRef.current.style.height = 'auto';
      } else {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
      }
    }
  }, [input]);

  // ── Data fetching ───────────────────────────────────────────────────────

  const fetchConfig = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/ai/config', { baseURL: '' });
      const json = res.data;
      const cfg: AIConfig = json.data ?? json;
      setAiConfig(cfg);
      // Init selections to defaults (only on first load)
      setSelectedProvider((prev) => prev || cfg.defaultProvider);
      setSelectedModel((prev) => {
        if (prev) return prev;
        const defaultProv = cfg.providers.find((p) => p.id === cfg.defaultProvider);
        return defaultProv?.models[0] ?? '';
      });
    } catch (err) {
      logError('Failed to fetch AI config:', err);
    }
  }, []);

  const loadSessions = useCallback(async () => {
    setIsLoadingSessions(true);
    try {
      const res = await apiClient.get('/api/ai/sessions', { baseURL: '' });
      const json = res.data;
      setSessions(json.data ?? json);
    } catch (err) {
      logError('Failed to load sessions:', err);
    } finally {
      setIsLoadingSessions(false);
    }
  }, []);

  // Update the `chat` query param so an expanded conversation survives refresh.
  const setChatParam = useCallback(
    (sessionId: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (sessionId) {
        params.set('chat', sessionId);
      } else {
        params.delete('chat');
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [searchParams, router, pathname]
  );

  const loadSession = useCallback(async (session: Session) => {
    setCurrentSession(session);
    sessionContextKeyRef.current = contextKey(session.context_snapshot);
    setShowSessionList(false);
    try {
      const res = await apiClient.get(`/api/ai/sessions/${session.id}`, { baseURL: '' });
      const json = res.data;
      const loaded: Session = json.data ?? json;
      setCurrentSession(loaded);
      
      const loadedMessages = (loaded as Session & { messages?: Array<{ id?: string; role: string; content: string; created_at?: string }> }).messages ?? [];
      setMessages(
        loadedMessages.map((m) => ({
          ...(m.id !== undefined && { id: m.id }),
          role: m.role as 'user' | 'assistant',
          content: m.content,
          ...(m.created_at !== undefined && { created_at: m.created_at }),
        }))
      );
    } catch (err) {
      logError('Failed to load session:', err);
    }
  }, []);

  const handleDeleteSession = useCallback(async (id: string) => {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'Hapus Percakapan',
      html: `<p>Apakah Anda yakin ingin menghapus riwayat obrolan ini?</p>`,
      showCancelButton: true,
      confirmButtonText: 'Ya, hapus',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      reverseButtons: true
    });
    
    if (!result.isConfirmed) return;

    try {
      await apiClient.delete(`/api/ai/sessions/${id}`, { baseURL: '' });
      if (currentSession?.id === id) {
        setCurrentSession(null);
        setMessages([]);
      }
      await loadSessions();
      setMenuOpenId(null);
    } catch (err) {
      logError('Failed to delete chat session:', err);
      Swal.fire({
        icon: 'error',
        title: 'Delete Failed',
        text: 'Failed to delete chat session.',
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false,
      });
    }
  }, [currentSession, loadSessions]);

  const createSession = useCallback(async (ctx: ContextSnapshot) => {
    const res = await apiClient.post('/api/ai/sessions', { context_snapshot: ctx }, { baseURL: '' });
    const json = res.data;
    const session: Session = json.data ?? json;
    sessionContextKeyRef.current = contextKey(ctx);
    setCurrentSession(session);
    setMessages([]);
    setSessions((prev) => [session, ...prev]);
    return session;
  }, []);

  const handleOpen = useCallback(async () => {
    setIsOpen(true);
    await Promise.all([loadSessions(), fetchConfig()]);
  }, [loadSessions, fetchConfig]);

  // Keep the `chat` query param in sync with the expanded conversation so a
  // browser refresh reopens the same chat. The param is only present while the
  // chat is expanded; collapsing or closing removes it.
  useEffect(() => {
    if (isOpen && isExpanded && currentSession) {
      setChatParam(currentSession.id);
    } else {
      setChatParam(null);
    }
  }, [isOpen, isExpanded, currentSession, setChatParam]);

  // Restore an expanded chat from the URL on first mount (e.g. after refresh).
  const didRestoreFromUrlRef = useRef(false);
  useEffect(() => {
    if (didRestoreFromUrlRef.current) return;
    const chatId = searchParams.get('chat');
    if (!chatId) return;
    didRestoreFromUrlRef.current = true;

    void (async () => {
      setIsOpen(true);
      setIsExpanded(true);
      await Promise.all([loadSessions(), fetchConfig()]);
      try {
        const res = await apiClient.get(`/api/ai/sessions/${chatId}`, { baseURL: '' });
        const json = res.data;
        const loaded: Session = json.data ?? json;
        await loadSession(loaded);
      } catch (err) {
        logError('Failed to restore chat session from URL:', err);
      }
    })();
  }, [searchParams, loadSessions, fetchConfig, loadSession]);

  const handleSend = useCallback(
    async (content: string) => {
      const text = content.trim();
      if (!text || isSending) return;
      setInput('');
      setIsSending(true);
      setLoadingStatus('Sedang berpikir...');
      setMessages((prev) => [...prev, { role: 'user', content: text }]);
      try {
        let session = currentSession;
        if (!session) session = await createSession(context);

        // Optimistically set a default title (first 100 chars of the question)
        // for brand-new sessions so the sidebar/header never shows an empty or
        // placeholder title while the AI-generated title is still pending.
        if (!session.title) {
          const defaultTitle = text.slice(0, 100).trim();
          const sessionId = session.id;
          session = { ...session, title: defaultTitle };
          setCurrentSession((prev) =>
            prev && prev.id === sessionId ? { ...prev, title: defaultTitle } : prev
          );
          setSessions((prev) =>
            prev.map((s) => (s.id === sessionId && !s.title ? { ...s, title: defaultTitle } : s))
          );
        }

        // Cookies carry the session; a 401 before the stream starts triggers one
        // shared refresh and a single retry of the same (replayable) JSON body.
        const res = await authFetch(`/api/ai/sessions/${session.id}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            content: text,
            ...(selectedProvider ? { provider: selectedProvider } : {}),
            ...(selectedModel ? { model: selectedModel } : {}),
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || errData.error || `HTTP Error ${res.status}`);
        }

        const reader = res.body?.getReader();
        if (!reader) throw new Error('Streaming not supported by browser.');

        const decoder = new TextDecoder();
        let aiText = '';
        let isFirstChunk = true;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunkStr = decoder.decode(value, { stream: true });
          const lines = chunkStr.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));
                
                if (data.type === 'tool_status') {
                  setLoadingStatus(data.content);
                } else if (data.type === 'chunk') {
                  if (isFirstChunk) {
                    isFirstChunk = false;
                    setIsSending(false); // Hide spinner
                    setMessages((prev) => [...prev, { role: 'assistant', content: '' }]);
                  }
                  aiText += data.content;
                  const chunkContent = aiText;
                  setMessages((prev) =>
                    prev.map((message, index) =>
                      index === prev.length - 1 ? { ...message, content: chunkContent } : message
                    )
                  );
                } else if (data.type === 'error') {
                   throw new Error(data.content);
                }
              } catch (e: unknown) {
                if (e instanceof SyntaxError) {
                  // Ignore parse errors from partial JSON
                } else {
                  throw e; // Bubble up stream errors
                }
              }
            }
          }
        }
        
        await loadSessions();
      } catch (err: unknown) {
        setIsSending(false);
        const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
        const errorMsg = apiErr?.response?.data?.message || apiErr?.message || 'Maaf, terjadi kesalahan. Silakan coba lagi.';
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: `**Error:** ${errorMsg}` },
        ]);
      } finally {
        setIsSending(false);
      }
    },
    [isSending, currentSession, context, createSession, loadSessions, selectedProvider, selectedModel]
  );

  const handleRestoreContext = useCallback(() => {
    if (currentSession) {
      onRestoreContext(currentSession.context_snapshot);
      sessionContextKeyRef.current = contextKey(currentSession.context_snapshot);
    }
  }, [currentSession, onRestoreContext]);

  const handleNewChat = useCallback(async () => {
    try {
      await createSession(context);
    } catch (error) {
      logError('Failed to create new chat session:', error);
      Swal.fire({
        icon: 'error',
        title: 'New Chat Failed',
        text: 'Failed to create a new chat session.',
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false,
      });
    }
  }, [context, createSession]);

  const handleRenameSubmit = useCallback(
    async (sessionId: string) => {
      if (!renameValue.trim()) return;
      try {
        await apiClient.put(`/api/ai/sessions/${sessionId}`, { title: renameValue }, { baseURL: '' });
        // Optimistic update
        setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, title: renameValue } : s)));
        if (currentSession?.id === sessionId) {
          setCurrentSession({ ...currentSession, title: renameValue } as Session);
        }
        setRenamingId(null);
        setRenameValue('');
      } catch (error) {
        logError('Failed to rename chat session:', error);
        Swal.fire({
          icon: 'error',
          title: 'Rename Failed',
          text: 'Failed to rename chat session.',
          toast: true,
          position: 'top-end',
          timer: 3000,
          showConfirmButton: false,
        });
      }
    },
    [renameValue, currentSession]
  );

  // ── Render ────────────────────────────────────────────────────────────────

  // The expanded sidebar and the collapsed history dropdown each already carry
  // their own "Chat baru" button, so the inline one is only offered when neither
  // of them is on screen.
  const isSidebarVisible = isExpanded && !isMobile;
  const isHistoryDropdownVisible = (!isExpanded || isMobile) && showSessionList;
  const showInlineNewChat = !isSidebarVisible && !isHistoryDropdownVisible;

  return (
    <>
      {/* ── Floating chat panel ── */}
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            bottom: isExpanded ? 0 : '88px',
            right: isExpanded ? 0 : (isMobile ? '16px' : '24px'),
            width: isExpanded ? '100vw' : (isMobile ? 'calc(100vw - 32px)' : '360px'),
            maxWidth: isExpanded ? '100vw' : 'calc(100vw - 32px)',
            height: isExpanded ? '100vh' : 'auto',
            maxHeight: isExpanded ? '100vh' : 'calc(100vh - 120px)',
            display: 'flex',
            flexDirection: (isExpanded && !isMobile) ? 'row' : 'column',
            background: '#fff',
            borderRadius: isExpanded ? 0 : '16px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
            border: isExpanded ? 'none' : '1px solid rgba(0,0,0,0.08)',
            zIndex: 1050,
            overflow: 'hidden',
            transition: 'width 0.25s ease, height 0.25s ease, max-height 0.25s ease, bottom 0.25s ease, right 0.25s ease, border-radius 0.25s ease',
          }}
        >
          {/* ── Sidebar (Only visible when expanded and not on mobile) ── */}
          {isExpanded && !isMobile && (
            renderSessionSidebar({
              isExpanded,
              isLoadingSessions,
              sessions,
              currentSession,
              renamingId,
              renameValue,
              menuOpenId,
              handleNewChat,
              loadSession,
              handleDeleteSession,
              handleRenameSubmit,
              setRenamingId,
              setRenameValue,
              setMenuOpenId,
            })
          )}

          {/* ── Main Chat Column ── */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
            {/* Header */}
            <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 14px',
              background: 'linear-gradient(135deg, #1E3A5F 0%, #2A5288 100%)',
              color: '#fff',
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <span style={{ fontSize: '16px' }}>✨</span>
              <span style={{ fontWeight: 600, fontSize: '14px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {currentSession?.title || 'AI Assistant'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
              <button
                title={isExpanded ? 'Perkecil' : 'Perlebar'}
                onClick={() => setIsExpanded((v) => !v)}
                style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '6px', color: '#fff', cursor: 'pointer', padding: '4px 7px', fontSize: '14px', lineHeight: 1, display: 'flex', alignItems: 'center' }}
              >
                {isExpanded ? <FaMinimize /> : <FaMaximize />}
              </button>
              {(!isExpanded || isMobile) && (
                <button
                  title="Riwayat percakapan"
                  onClick={() => { setShowSessionList((v) => !v); if (!showSessionList) void loadSessions(); }}
                  style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '6px', color: '#fff', cursor: 'pointer', padding: '4px 7px', fontSize: '14px', lineHeight: 1, display: 'flex', alignItems: 'center' }}
                >
                  <FaClockRotateLeft />
                </button>
              )}
              <button
                title="Tutup"
                onClick={() => setIsOpen(false)}
                style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '6px', color: '#fff', cursor: 'pointer', padding: '4px 8px', fontSize: '14px', lineHeight: 1, display: 'flex', alignItems: 'center' }}
              >
                <FaXmark />
              </button>
            </div>
          </div>

          {/* Context changed banner */}
          {contextChanged && (
            <div style={{ background: '#fff3cd', borderBottom: '1px solid #ffc107', padding: '6px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
              <span style={{ fontSize: '11px', color: '#664d03' }}>⚠️ Filter berubah</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={handleRestoreContext}
                  style={{ background: 'none', border: 'none', color: '#856404', cursor: 'pointer', fontSize: '11px', textDecoration: 'underline', padding: 0 }}
                >
                  ↩ Pulihkan
                </button>
                <button
                  onClick={() => void handleNewChat()}
                  style={{ background: 'none', border: 'none', color: '#6c757d', cursor: 'pointer', fontSize: '11px', textDecoration: 'underline', padding: 0 }}
                >
                  + Chat baru
                </button>
              </div>
            </div>
          )}

          {/* Session list (Only shown in floating mode or on mobile) */}
          {(!isExpanded || isMobile) && showSessionList && (
            renderSessionDropdown({
              isLoadingSessions,
              sessions,
              currentSession,
              renamingId,
              renameValue,
              menuOpenId,
              handleNewChat,
              loadSession,
              handleDeleteSession,
              handleRenameSubmit,
              setRenamingId,
              setRenameValue,
              setMenuOpenId,
            })
          )}

          {/* Context label */}
          <div style={{ padding: '5px 12px', background: '#f8f9fa', borderBottom: '1px solid #e9ecef', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span style={{ fontSize: '10px', color: '#6c757d', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>📌 {contextLabel(context)}</span>
            {showInlineNewChat && (
              <button
                onClick={() => void handleNewChat()}
                title="Chat baru"
                style={{ background: 'none', border: '1px solid #1E3A5F', borderRadius: '10px', color: '#1E3A5F', cursor: 'pointer', fontSize: '11px', padding: '2px 8px', flexShrink: 0, whiteSpace: 'nowrap' }}
              >
                + Chat baru
              </button>
            )}
          </div>

          {/* Messages area */}
          {renderChatMessages({ messages, isSending, loadingStatus, handleSend, messagesEndRef })}

          {/* Input area */}
          <div style={{ padding: '10px 12px 6px', borderTop: '1px solid #e9ecef', display: 'flex', flexDirection: 'column', gap: '8px', background: '#fff', flexShrink: 0 }}>
            
            {/* Input field + Send button */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
              <Form.Control
                as="textarea"
                ref={textareaRef as React.Ref<HTMLTextAreaElement>}
                rows={1}
                placeholder="Ketik pertanyaan..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend(input);
                  }
                }}
                disabled={isSending}
                style={{ resize: 'none', fontSize: '13px', borderRadius: '12px', border: '1px solid #dee2e6', overflowY: 'auto' }}
              />
              <button
                onClick={() => void handleSend(input)}
                disabled={isSending || !input.trim()}
                style={{
                  background: 'linear-gradient(135deg, #1E3A5F, #2A5288)',
                  border: 'none',
                  borderRadius: '12px',
                  color: '#fff',
                  cursor: isSending || !input.trim() ? 'not-allowed' : 'pointer',
                  opacity: isSending || !input.trim() ? 0.6 : 1,
                  fontSize: '16px',
                  height: '38px',
                  minWidth: '44px',
                  flexShrink: 0,
                }}
              >
                {isSending ? <Spinner size="sm" style={{ width: '14px', height: '14px' }} /> : '→'}
              </button>
            </div>

            {/* AI Provider & Model Selectors */}
            {renderProviderModelSelector({
              aiConfig,
              selectedProvider,
              setSelectedProvider,
              selectedModel,
              setSelectedModel,
              modelSearch,
              setModelSearch,
              showModelDropdown,
              setShowModelDropdown,
              dropdownRef,
            })}
          </div>
          </div>
          {/* ── End Main Chat Column ── */}
        </div>
      )}

      {/* ── Floating Action Button ── */}
      {!isOpen && (
        <button
          onClick={() => void handleOpen()}
          title="Tanya AI Assistant"
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #1E3A5F 0%, #2A5288 100%)',
            border: 'none',
            boxShadow: '0 4px 16px rgba(30, 58, 95, 0.4)',
            color: '#fff',
            cursor: 'pointer',
            fontSize: '22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1051,
            transition: 'transform 0.2s ease, background 0.2s ease, box-shadow 0.2s ease',
          }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1.1)'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)'; }}
        >
          ✨
        </button>
      )}
    </>
  );
}
