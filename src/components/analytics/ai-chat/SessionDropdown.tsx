/**
 * Collapsed/mobile session history dropdown for the AI chat panel, extracted
 * verbatim from `src/components/analytics/AIChatPanel.tsx`. Kept separate from the
 * expanded sidebar on purpose: the two lists differ in styling and spacing.
 */

import { Spinner, Form } from 'react-bootstrap';
import type { Session } from './types';

interface SessionDropdownProps {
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

export function renderSessionDropdown({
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
}: SessionDropdownProps) {
  return (
  <div style={{ maxHeight: '200px', overflowY: 'auto', background: '#fafafa', borderBottom: '1px solid #e9ecef', flexShrink: 0 }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderBottom: '1px solid #e9ecef' }}>
      <span style={{ fontSize: '11px', fontWeight: 600, color: '#6c757d' }}>Riwayat Percakapan</span>
      <button
        onClick={() => void handleNewChat()}
        style={{ background: 'none', border: '1px solid #1E3A5F', borderRadius: '10px', color: '#1E3A5F', cursor: 'pointer', fontSize: '11px', padding: '2px 8px' }}
      >
        + Chat baru
      </button>
    </div>
    {isLoadingSessions ? (
      <div style={{ textAlign: 'center', padding: '12px' }}><Spinner size="sm" /></div>
    ) : sessions.length === 0 ? (
      <p style={{ textAlign: 'center', color: '#6c757d', fontSize: '12px', padding: '12px', margin: 0 }}>Belum ada percakapan</p>
    ) : (
      sessions.map((s) => (
        <div
          key={s.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '7px 12px',
            borderBottom: '1px solid #f0f0f0',
            background: currentSession?.id === s.id ? '#e8f0fe' : 'transparent',
            cursor: 'pointer',
          }}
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
                style={{ fontSize: '12px' }}
              />
              <button type="submit" style={{ background: '#1E3A5F', border: 'none', borderRadius: '6px', color: '#fff', cursor: 'pointer', fontSize: '11px', padding: '2px 8px' }}>✓</button>
            </Form>
          ) : (
            <>
              <span
                style={{ flexGrow: 1, minWidth: 0, fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                onClick={() => void loadSession(s)}
              >
                {s.title || 'Percakapan baru'}
              </span>
              <div style={{ position: 'relative', flexShrink: 0 }}>
                <button
                  className="session-menu-btn"
                  title="Opsi"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0 4px', fontSize: '14px', color: '#adb5bd', flexShrink: 0 }}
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
                      style={{ display: 'block', width: '100%', padding: '8px 12px', textAlign: 'left', background: 'none', border: 'none', borderBottom: '1px solid #e9ecef', fontSize: '11px', cursor: 'pointer', color: '#495057' }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = '#f8f9fa'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                    >
                      Edit
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); void handleDeleteSession(s.id); }}
                      style={{ display: 'block', width: '100%', padding: '8px 12px', textAlign: 'left', background: 'none', border: 'none', fontSize: '11px', cursor: 'pointer', color: '#dc3545' }}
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
  );
}
