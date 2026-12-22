import React, { useState } from 'react';
import { Dropdown, Form, OverlayTrigger, Tooltip } from 'react-bootstrap';
import { FaFilter, FaSave, FaBookmark, FaInfoCircle } from 'react-icons/fa';
import { RiListSettingsLine } from 'react-icons/ri';

import { renderIcon } from './FilterSidebar.utils';
import { ClearButton } from '@/components/common/ClearButton';
import { ManageFiltersModal } from './saved-filters/ManageFiltersModal';
import { SaveFilterNameModal } from './saved-filters/SaveFilterNameModal';
import type { RenameState } from './saved-filters/types';
import type { FilterSidebarProps } from './FilterSidebar.types';

type SavedFiltersManagerProps = Pick<
  FilterSidebarProps,
  | 'savedFilters'
  | 'activeFilterId'
  | 'savedFiltersLoading'
  | 'onSaveFilter'
  | 'onUpdateFilter'
  | 'onLoadFilter'
  | 'onDeleteFilter'
  | 'onRenameFilter'
  | 'onClearActiveFilter'
  | 'onReorderFilter'
> & {
  handleResetFilters: () => void;
};

export const SavedFiltersManager: React.FC<SavedFiltersManagerProps> = ({
  savedFilters = [],
  activeFilterId = null,
  savedFiltersLoading = false,
  onSaveFilter = async () => ({ success: false, duplicateName: false }),
  onUpdateFilter,
  onLoadFilter = () => {},
  onDeleteFilter = () => {},
  onRenameFilter = async () => ({ success: false, duplicateName: false }),
  onClearActiveFilter = () => {},
  onReorderFilter = () => {},
  handleResetFilters,
}) => {
  const [showSavedFilters, setShowSavedFilters] = useState(false);
  const [showManageModal, setShowManageModal] = useState(false);
  const [renameState, setRenameState] = useState<RenameState>(null);

  const [showSaveDropdown, setShowSaveDropdown] = useState(false);
  const [showSaveAsNewModal, setShowSaveAsNewModal] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [saveModalName, setSaveModalName] = useState('');
  const [saveModalError, setSaveModalError] = useState<string | null>(null);
  const [saveModalLoading, setSaveModalLoading] = useState(false);

  const saveButtonEnabled = true;
  // Always allow updating the active filter: the update modal doubles as a
  // rename dialog, and whether the filters "changed" is intentionally not
  // tracked (tracking it broke across the desktop/mobile sidebar instances).
  const canUpdateFilter = !!activeFilterId;
  const activeFilterName = activeFilterId
    ? savedFilters.find((f) => f.id === activeFilterId)?.name ?? ''
    : '';

  const handleSaveModalChange = (value: string) => {
    setSaveModalName(value);
    setSaveModalError(null);
  };

  const closeSaveAsNewModal = () => {
    setShowSaveAsNewModal(false);
    setSaveModalName('');
    setSaveModalError(null);
  };

  const closeUpdateModal = () => {
    setShowUpdateModal(false);
    setSaveModalName('');
    setSaveModalError(null);
  };

  const submitSaveAsNew = async () => {
    if (!saveModalName.trim()) return;
    setSaveModalLoading(true);
    const result = await onSaveFilter(saveModalName.trim());
    setSaveModalLoading(false);
    if (result?.duplicateName) {
      setSaveModalError(`"${saveModalName.trim()}" already exists`);
    } else if (!result?.success) {
      setSaveModalError('Failed to save filter. Please try again.');
    } else {
      closeSaveAsNewModal();
    }
  };

  const submitUpdateFilter = async () => {
    if (!saveModalName.trim() || !activeFilterId) return;
    setSaveModalLoading(true);
    const result = onUpdateFilter
      ? await onUpdateFilter(activeFilterId, saveModalName.trim())
      : { success: false };
    setSaveModalLoading(false);
    if (result?.duplicateName) {
      setSaveModalError(`"${saveModalName.trim()}" already exists`);
    } else if (!result?.success) {
      setSaveModalError('Failed to save filter. Please try again.');
    } else {
      closeUpdateModal();
    }
  };

  return (
    <>
      <div className="mb-3">
        <Form.Label className="fw-semibold text-muted small d-flex align-items-center gap-1">
          My filter
          <OverlayTrigger
            placement="top"
            overlay={
              <Tooltip id="my-filter-tooltip">
                My filters can be saved and reused later.
              </Tooltip>
            }
          >
            <span style={{ cursor: 'default', lineHeight: 1 }}>
              {renderIcon(FaInfoCircle, { size: 12, color: '#9ca3af' })}
            </span>
          </OverlayTrigger>
        </Form.Label>
        <div className="d-flex align-items-stretch gap-2">
          {/* Filter selector dropdown */}
          <Dropdown
            show={showSavedFilters}
            onToggle={(isOpen: boolean | null) => {
              setShowSavedFilters(isOpen ?? false);
            }}
            className="flex-grow-1"
          >
            <Dropdown.Toggle
              variant="outline-secondary"
              className="w-100 d-flex align-items-center justify-content-between filter-selector-toggle filter-selector-no-caret position-relative"
              style={{
                textAlign: 'left',
                fontSize: '14px',
                borderColor: activeFilterId ? 'var(--bs-primary)' : undefined,
                color: activeFilterId ? 'var(--bs-primary)' : undefined,
                paddingRight: activeFilterId ? '2rem' : undefined,
              }}
            >
              <span className="d-flex align-items-center gap-2 text-truncate">
                {renderIcon(FaFilter, { size: 14, color: activeFilterId ? 'var(--bs-primary)' : '#6b7280' })}
                <span className="text-truncate">
                  {activeFilterId
                    ? savedFilters.find((f) => f.id === activeFilterId)?.name ?? 'Select filter'
                    : 'Select filter'}
                </span>
              </span>
              {activeFilterId && (
                <span
                  className="position-absolute end-0 top-50 translate-middle-y me-1"
                  style={{ zIndex: 5 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <ClearButton
                    onClick={() => {
                      handleResetFilters();
                      onClearActiveFilter();
                    }}
                  />
                </span>
              )}
            </Dropdown.Toggle>

            <Dropdown.Menu className="w-100 p-2" style={{ minWidth: '220px' }}>
              {savedFiltersLoading ? (
                <div className="text-center text-muted small py-2">Loading…</div>
              ) : savedFilters.length === 0 ? (
                <div className="text-center text-muted small py-2">No saved filters yet</div>
              ) : (
                savedFilters.map((filter) => {
                  const isActive = filter.id === activeFilterId;
                  return (
                    <div
                      key={filter.id}
                      className={`d-flex align-items-center gap-1 px-2 py-1 rounded mb-1 ${
                        isActive ? 'bg-primary bg-opacity-10' : ''
                      }`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        if (isActive) {
                          handleResetFilters();
                          onClearActiveFilter();
                        } else {
                          onLoadFilter(filter);
                        }
                        setShowSavedFilters(false);
                      }}
                    >
                      {/* Active check */}
                      <span style={{ width: '16px', flexShrink: 0, color: 'var(--bs-primary)', fontSize: '12px' }}>
                        {isActive ? '✓' : ''}
                      </span>
                      {/* Filter name */}
                      <span className="flex-grow-1 text-truncate" style={{ fontSize: '14px' }}>
                        {filter.name}
                      </span>
                    </div>
                  );
                })
              )}

              {savedFilters.length > 0 && (
                <>
                  <Dropdown.Divider />
                  <Dropdown.Item
                    as="button"
                    type="button"
                    className="d-flex align-items-center gap-2 text-muted"
                    style={{ fontSize: '14px' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowSavedFilters(false);
                      setShowManageModal(true);
                    }}
                  >
                    {renderIcon(RiListSettingsLine, { size: 14 })}
                    Manage filters
                  </Dropdown.Item>
                </>
              )}
            </Dropdown.Menu>
          </Dropdown>

          {/* Save button with dropdown */}
          <Dropdown
            show={showSaveDropdown}
            onToggle={(isOpen: boolean | null) => {
              if (saveButtonEnabled) setShowSaveDropdown(isOpen ?? false);
            }}
            drop="down"
            align="end"
          >
            <Dropdown.Toggle
              as="button"
              id="saved-filter-save-btn"
              disabled={!saveButtonEnabled}
              title="Save filter"
              aria-label="Save filter"
              style={{
                width: '38px',
                height: '38px',
                flexShrink: 0,
                borderRadius: '8px',
                border: `1px solid ${saveButtonEnabled ? 'var(--bs-primary)' : '#dee2e6'}`,
                backgroundColor: saveButtonEnabled ? 'var(--bs-primary)' : '#f8f9fa',
                color: saveButtonEnabled ? '#fff' : '#adb5bd',
                cursor: saveButtonEnabled ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s ease',
                padding: 0,
              }}
              onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                e.preventDefault();
                if (saveButtonEnabled) setShowSaveDropdown((v) => !v);
              }}
            >
              {renderIcon(FaSave, { size: 16 })}
            </Dropdown.Toggle>

            <Dropdown.Menu
              align="end"
              style={{
                minWidth: '200px',
                borderRadius: '10px',
                boxShadow: '0 6px 20px rgba(0,0,0,0.12)',
                border: '1px solid #e5e7eb',
                padding: '6px',
                marginTop: '4px',
              }}
            >
              {/* Save as new */}
              <Dropdown.Item
                as="button"
                type="button"
                className="d-flex align-items-center gap-2 save-action-item"
                style={{ fontSize: '14px', borderRadius: '6px', padding: '8px 10px' }}
                onClick={() => {
                  setShowSaveDropdown(false);
                  setSaveModalName('');
                  setSaveModalError(null);
                  setShowSaveAsNewModal(true);
                }}
              >
                {renderIcon(FaSave, { size: 14 })}
                Save as new
              </Dropdown.Item>

              {/* Update existing */}
              {canUpdateFilter && (
                <Dropdown.Item
                  as="button"
                  type="button"
                  className="d-flex align-items-center gap-2 save-action-item save-action-item--update"
                  style={{ fontSize: '14px', borderRadius: '6px', padding: '8px 10px' }}
                  onClick={() => {
                    setShowSaveDropdown(false);
                    setSaveModalName(activeFilterName);
                    setSaveModalError(null);
                    setShowUpdateModal(true);
                  }}
                >
                  {renderIcon(FaBookmark, { size: 14 })}
                  <span style={{ fontWeight: 500 }}>
                    Update {activeFilterName}
                  </span>
                </Dropdown.Item>
              )}
            </Dropdown.Menu>
          </Dropdown>
        </div>
      </div>

      {/* Save As New Modal */}
      <SaveFilterNameModal
        show={showSaveAsNewModal}
        onHide={closeSaveAsNewModal}
        title="Save Filter"
        placeholder="e.g. Food & Dining"
        name={saveModalName}
        error={saveModalError}
        loading={saveModalLoading}
        canSubmit={true}
        onChange={handleSaveModalChange}
        onSubmit={submitSaveAsNew}
      />

      {/* Update Existing Modal */}
      <SaveFilterNameModal
        show={showUpdateModal}
        onHide={closeUpdateModal}
        title={`Update ${activeFilterName}`}
        placeholder="Filter name…"
        name={saveModalName}
        error={saveModalError}
        loading={saveModalLoading}
        canSubmit={canUpdateFilter}
        onChange={handleSaveModalChange}
        onSubmit={submitUpdateFilter}
      />

      <ManageFiltersModal
        show={showManageModal}
        onHide={() => setShowManageModal(false)}
        savedFilters={savedFilters}
        renameState={renameState}
        setRenameState={setRenameState}
        onRenameFilter={onRenameFilter}
        onDeleteFilter={onDeleteFilter}
        onReorderFilter={onReorderFilter}
      />
    </>
  );
};
