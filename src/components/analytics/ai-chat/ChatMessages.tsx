/**
 * Message list, suggested questions and the "thinking" bubble of the AI chat
 * panel, extracted verbatim from `src/components/analytics/AIChatPanel.tsx`.
 */

import type { RefObject } from 'react';
import { Spinner } from 'react-bootstrap';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { MARKDOWN_COMPONENTS } from './markdownComponents';
import type { Message } from './types';

// ─── Suggested questions ─────────────────────────────────────────────────────

const SUGGESTED_QUESTIONS = [
  'Di mana potensi penghematan terbesar saya?',
  'Kategori mana yang paling boros bulan ini?',
  'Bagaimana tren pengeluaran saya dibanding periode sebelumnya?',
];

interface ChatMessagesProps {
  messages: Message[];
  isSending: boolean;
  loadingStatus: string;
  handleSend: (content: string) => Promise<void>;
  messagesEndRef: RefObject<HTMLDivElement | null>;
}

export function renderChatMessages({
  messages,
  isSending,
  loadingStatus,
  handleSend,
  messagesEndRef,
}: ChatMessagesProps) {
  return (
  <div style={{ flex: 1, overflowY: 'auto', padding: '12px', minHeight: 0 }}>
    {messages.length === 0 && !isSending && (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <p style={{ color: '#6c757d', fontSize: '12px', margin: '0 0 4px' }}>Tanyakan apa saja tentang data ini:</p>
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            onClick={() => void handleSend(q)}
            style={{
              background: '#f8f9fa',
              border: '1px solid #dee2e6',
              borderRadius: '12px',
              color: '#495057',
              cursor: 'pointer',
              fontSize: '12px',
              padding: '7px 12px',
              textAlign: 'left',
              transition: 'background 0.15s',
            }}
            onMouseEnter={(e) => { (e.target as HTMLButtonElement).style.background = '#e9ecef'; }}
            onMouseLeave={(e) => { (e.target as HTMLButtonElement).style.background = '#f8f9fa'; }}
          >
            {q}
          </button>
        ))}
      </div>
    )}

    {messages.map((msg, i) => (
      <div key={i} style={{ display: 'flex', marginBottom: '10px', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
        <div
          style={{
            maxWidth: '82%',
            // Flex items default to min-width:auto, which lets a wide
            // table push the bubble past maxWidth instead of scrolling.
            minWidth: 0,
            padding: '8px 12px',
            borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
            background: msg.role === 'user'
              ? 'linear-gradient(135deg, #1E3A5F, #2A5288)'
              : '#f1f3f5',
            color: msg.role === 'user' ? '#fff' : '#212529',
            fontSize: '13px',
            lineHeight: '1.55',
            whiteSpace: msg.role === 'user' ? 'pre-wrap' : 'normal',
            wordBreak: 'break-word',
          }}
          className={msg.role === 'user' ? 'ai-chat-user-msg' : 'ai-chat-assistant-msg'}
        >
          {msg.role === 'user' ? (
            msg.content
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={MARKDOWN_COMPONENTS}
            >
              {msg.content}
            </ReactMarkdown>
          )}
        </div>
      </div>
    ))}

    {isSending && (
      <div style={{ display: 'flex', marginBottom: '10px' }}>
        <div style={{ padding: '8px 14px', borderRadius: '16px 16px 16px 4px', background: '#f1f3f5', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Spinner size="sm" style={{ width: '14px', height: '14px' }} />
          <span style={{ color: '#6c757d' }}>{loadingStatus}</span>
        </div>
      </div>
    )}
    <div ref={messagesEndRef} />
  </div>
  );
}
