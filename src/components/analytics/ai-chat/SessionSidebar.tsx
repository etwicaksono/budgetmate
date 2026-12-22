/**
 * Expanded-mode session sidebar for the AI chat panel, extracted verbatim from
 * `src/components/analytics/AIChatPanel.tsx`. A plain render function so the
 * React tree keeps its previous shape; the panel owns all state and handlers.
 */

import { Spinner, Form } from 'react-bootstrap';
import type { Session } from './types';

interface SessionSidebarProps {
  isExpanded: boolean;
  isLoadingSessions: boolean;
  sessions: Session[];
  currentSession: Session | null;
  renamingId: string | null;
  renameValue: string;
  menuOpenId: string | null;
  handleNewChat: () => Promise<void>;
  loadSession: (session: Session) => Promise<void>;
  handleDeleteSession: (id: string) => Promise<void>;
  handleRenameSubmit: (sessionId: string) => Promise<void>;
  setRenamingId: (id: string | null) => void;
  setRenameValue: (value: string) => void;
  setMenuOpenId: (id: string | null) => void;
}

export function renderSessionSidebar({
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
}: SessionSidebarProps) {
  return (
  <div style={{ width: '260px', background: '#f9f9f9', borderRight: '1px solid #e9ecef', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
    <div style={{ padding: '14px', borderBottom: '1px solid #e9ecef' }}>
      <button
        onClick={() => void handleNewChat()}
        style={{ width: '100%', background: '#fff', border: '1px solid #dee2e6', borderRadius: '8px', padding: '8px', color: '#212529', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', transition: 'background 0.15s' }}
        onMouseEnter={(e) => { e.currentTarget.style.background = '#f8f9fa'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; }}
      >
        <span style={{ fontSize: '16px' }}>+</span> Chat baru
      </button>
    </div>
    <div style={{ flex: 1, overflowY: 'auto' }}>
      <div style={{ padding: isExpanded ? '12px 24px 6px' : '12px 14px 6px', fontSize: '11px', fontWeight: 600, color: '#adb5bd', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Riwayat Percakapan
      </div>
      {isLoadingSessions ? (
        <div style={{ textAlign: 'center', padding: '20px' }}><Spinner size="sm" /></div>
      ) : sessions.length === 0 ? (
        <p style={{ textAlign: 'center', color: '#6c757d', fontSize: '12px', padding: '20px', margin: 0 }}>Belum ada percakapan</p>
      ) : (
        sessions.map((s) => (
          <div
            key={s.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: isExpanded ? '12px 24px' : '10px 14px',
              background: currentSession?.id === s.id ? '#e8f0fe' : 'transparent',
              cursor: 'pointer',
              transition: 'background 0.15s',
            }}
            onMouseEnter={(e) => { if (currentSession?.id !== s.id) e.currentTarget.style.background = '#f1f3f5'; }}
            onMouseLeave={(e) => { if (currentSession?.id !== s.id) e.currentTarget.style.background = 'transparent'; }}
          >
            {renamingId === s.id ? (
              <Form
                className="d-flex gap-1 w-100"
                onSubmit={(e) => { e.preventDefault(); void handleRenameSubmit(s.id); }}
              >
                <Form.Control
                  size="sm"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  autoFocus
                  onBlur={() => { setRenamingId(null); setRenameValue(''); }}
                  style={{ fontSize: '13px' }}
                />
                <button type="submit" style={{ background: '#1E3A5F', border: 'none', borderRadius: '4px', color: '#fff', cursor: 'pointer', fontSize: '11px', padding: '2px 8px' }}>✓</button>
              </Form>
            ) : (
              <>
                <span
                  style={{ flexGrow: 1, minWidth: 0, fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: currentSession?.id === s.id ? '#1E3A5F' : '#495057', fontWeight: currentSession?.id === s.id ? 500 : 400 }}
                  onClick={() => void loadSession(s)}
                >
                  {s.title || 'Percakapan baru'}
                </span>
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <button
                    className="session-menu-btn"
                    title="Opsi"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0 4px', fontSize: '14px', color: '#adb5bd', flexShrink: 0, opacity: currentSession?.id === s.id || menuOpenId === s.id ? 1 : 0.4 }}
                    onClick={(e) => { e.stopPropagation(); setMenuOpenId(menuOpenId === s.id ? null : s.id); }}
                  >
                    ⋮
                  </button>
                  {menuOpenId === s.id && (
                    <div
                      className="session-menu-dropdown"
                      style={{
                        position: 'absolute',
                        right: 0,
                        top: '100%',
                        background: '#fff',
                        border: '1px solid #dee2e6',
                        borderRadius: '8px',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                        zIndex: 10,
                        minWidth: '100px',
                        overflow: 'hidden'
                      }}
                    >
                      <button
                        onClick={(e) => { e.stopPropagation(); setMenuOpenId(null); setRenamingId(s.id); setRenameValue(s.title ?? ''); }}
                        style={{ display: 'block', width: '100%', padding: '8px 12px', textAlign: 'left', background: 'none', border: 'none', borderBottom: '1px solid #e9ecef', fontSize: '12px', cursor: 'pointer', color: '#495057' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = '#f8f9fa'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); void handleDeleteSession(s.id); }}
                        style={{ display: 'block', width: '100%', padding: '8px 12px', textAlign: 'left', background: 'none', border: 'none', fontSize: '12px', cursor: 'pointer', color: '#dc3545' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = '#f8f9fa'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                      >
                        Hapus
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ))
      )}
    </div>
  </div>
  );
}
