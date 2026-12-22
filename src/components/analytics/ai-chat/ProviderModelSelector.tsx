/**
 * AI provider and model selectors of the AI chat panel, extracted verbatim from
 * `src/components/analytics/AIChatPanel.tsx`. A plain render function so the
 * React tree keeps its previous shape; the panel owns the state, the click
 * outside listener and the localStorage persistence.
 */

import type { RefObject } from 'react';
import type { AIConfig } from './types';

interface ProviderModelSelectorProps {
  aiConfig: AIConfig | null;
  selectedProvider: string;
  setSelectedProvider: (id: string) => void;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  modelSearch: string;
  setModelSearch: (value: string) => void;
  showModelDropdown: boolean;
  setShowModelDropdown: (open: boolean) => void;
  dropdownRef: RefObject<HTMLDivElement | null>;
}

export function renderProviderModelSelector({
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
}: ProviderModelSelectorProps) {
  return (
  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
    <span style={{ fontSize: '11px', color: '#adb5bd', fontWeight: 600 }}>AI:</span>

    <div style={{ position: 'relative' }}>
      <select
        value={selectedProvider}
        onChange={(e) => {
          const pId = e.target.value;
          setSelectedProvider(pId);
          const p = aiConfig?.providers.find((prov) => prov.id === pId);
          if (p) setSelectedModel(p.models[0] ?? '');
        }}
        style={{
          padding: '2px 18px 2px 8px',
          borderRadius: '6px',
          border: '1px solid transparent',
          fontSize: '11px',
          background: '#f1f3f5',
          color: '#495057',
          outline: 'none',
          cursor: 'pointer',
          transition: 'border 0.2s, background 0.2s',
          appearance: 'none',
        }}
        onFocus={(e) => { e.currentTarget.style.border = '1px solid #dee2e6'; e.currentTarget.style.background = '#fff'; }}
        onBlur={(e) => { e.currentTarget.style.border = '1px solid transparent'; e.currentTarget.style.background = '#f1f3f5'; }}
      >
        {(aiConfig?.providers ?? []).map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
      <div style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', fontSize: '9px', color: '#adb5bd' }}>▼</div>
    </div>

    <div ref={dropdownRef} style={{ position: 'relative', flexGrow: 1, maxWidth: '180px' }}>
      <input
        type="text"
        value={showModelDropdown ? modelSearch : selectedModel}
        onChange={(e) => {
          setModelSearch(e.target.value);
          setShowModelDropdown(true);
        }}
        onClick={() => {
          setModelSearch('');
          setShowModelDropdown(true);
        }}
        placeholder="Cari model..."
        style={{
          width: '100%',
          padding: '2px 18px 2px 8px',
          borderRadius: '6px',
          border: '1px solid transparent',
          fontSize: '11px',
          background: '#f1f3f5',
          color: '#495057',
          outline: 'none',
          cursor: 'text',
          transition: 'border 0.2s',
        }}
        onFocus={(e) => { e.currentTarget.style.border = '1px solid #dee2e6'; e.currentTarget.style.background = '#fff'; }}
        onBlur={(e) => { e.currentTarget.style.border = '1px solid transparent'; e.currentTarget.style.background = '#f1f3f5'; }}
      />
      <div style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', fontSize: '9px', color: '#adb5bd' }}>▼</div>

      {showModelDropdown && (
        <div
          style={{
            position: 'absolute',
            bottom: '100%',
            left: 0,
            minWidth: '200px',
            marginBottom: '4px',
            background: '#fff',
            border: '1px solid #dee2e6',
            borderRadius: '8px',
            boxShadow: '0 -4px 12px rgba(0,0,0,0.1)',
            maxHeight: '200px',
            overflowY: 'auto',
            zIndex: 10,
          }}
        >
          {(aiConfig?.providers.find((p) => p.id === selectedProvider)?.models ?? [])
            .filter((m) => m.toLowerCase().includes(modelSearch.toLowerCase()))
            .map((m) => (
              <div
                key={m}
                onClick={() => {
                  setSelectedModel(m);
                  setShowModelDropdown(false);
                }}
                style={{
                  padding: '6px 10px',
                  fontSize: '11px',
                  cursor: 'pointer',
                  background: m === selectedModel ? '#e8f0fe' : 'transparent',
                  color: m === selectedModel ? '#1E3A5F' : '#212529',
                  fontWeight: m === selectedModel ? 600 : 400,
                }}
                onMouseEnter={(e) => {
                  if (m !== selectedModel) e.currentTarget.style.background = '#f8f9fa';
                }}
                onMouseLeave={(e) => {
                  if (m !== selectedModel) e.currentTarget.style.background = 'transparent';
                }}
              >
                {m}
              </div>
            ))}
          {(aiConfig?.providers.find((p) => p.id === selectedProvider)?.models ?? []).filter((m) => m.toLowerCase().includes(modelSearch.toLowerCase())).length === 0 && (
            <div style={{ padding: '6px 10px', fontSize: '11px', color: '#6c757d', textAlign: 'center' }}>
              Model tidak ditemukan
            </div>
          )}
        </div>
      )}
    </div>
  </div>
  );
}
