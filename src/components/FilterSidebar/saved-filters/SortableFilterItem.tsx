import React from 'react';
import { Form, Button } from 'react-bootstrap';
import Swal from 'sweetalert2';
import { FaGripVertical } from 'react-icons/fa';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import type { SavedFilter } from '@/services/savedFilterService';
import type { RenameState, SetRenameState, RenameFilterHandler } from './types';

interface SortableFilterItemProps {
  filter: SavedFilter;
  renameState: RenameState;
  setRenameState: SetRenameState;
  onRenameFilter: RenameFilterHandler;
  onDeleteFilter: (id: string) => void;
}

export const SortableFilterItem: React.FC<SortableFilterItemProps> = ({
  filter,
  renameState,
  setRenameState,
  onRenameFilter,
  onDeleteFilter,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: filter.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 1 : 0,
    boxShadow: isDragging ? '0 5px 15px rgba(0, 0, 0, 0.15)' : 'none',
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`list-group-item d-flex align-items-center justify-content-between p-3 bg-white ${isDragging ? 'opacity-75' : ''}`}
    >
      <div className="d-flex align-items-center flex-grow-1 overflow-hidden">
        <div
          {...attributes}
          {...listeners}
          className="me-3 text-muted d-flex align-items-center justify-content-center"
          style={{ cursor: isDragging ? 'grabbing' : 'grab', width: '20px', height: '100%', outline: 'none' }}
          title="Drag to reorder"
        >
          <FaGripVertical />
        </div>
        {renameState?.id === filter.id ? (
          <Form.Control
            autoFocus
            size="sm"
            type="text"
            value={renameState.value}
            onChange={(e) => setRenameState({ id: filter.id, value: e.target.value })}
            onKeyDown={async (e) => {
              if (e.key === 'Enter' && renameState.value.trim()) {
                const result = await onRenameFilter(filter.id, renameState.value.trim());
                if (result.duplicateName) {
                  Swal.fire({ icon: 'error', title: 'Name already exists', text: `You already have a filter named "${renameState.value.trim()}".`, confirmButtonColor: '#0d6efd' });
                } else {
                  setRenameState(null);
                }
              }
              if (e.key === 'Escape') setRenameState(null);
            }}
            onBlur={(e) => {
              const listItem = e.currentTarget.closest('li');
              if (listItem && !listItem.contains(e.relatedTarget as Node)) {
                setRenameState(null);
              }
            }}
            className="me-3"
          />
        ) : (
          <span className="fw-medium text-truncate me-3" style={{ fontSize: '15px', userSelect: 'none' }}>{filter.name}</span>
        )}
      </div>

      <div className="d-flex align-items-center gap-2 flex-shrink-0">
        {renameState?.id === filter.id ? (
          <Button
            variant="link"
            className="p-0 text-primary text-decoration-none"
            aria-label={`Save rename for ${filter.name}`}
            title="Save"
            onClick={async (e) => {
              e.preventDefault();
              if (renameState.value.trim()) {
                const result = await onRenameFilter(filter.id, renameState.value.trim());
                if (result.duplicateName) {
                  Swal.fire({ icon: 'error', title: 'Name already exists', text: `You already have a filter named "${renameState.value.trim()}".`, confirmButtonColor: '#0d6efd' });
                } else {
                  setRenameState(null);
                }
              } else {
                setRenameState(null);
              }
            }}
          >
            ✓ Save
          </Button>
        ) : (
          <Button
            variant="link"
            className="p-0 text-muted text-decoration-none"
            aria-label={`Rename ${filter.name}`}
            title="Rename"
            onClick={() => setRenameState({ id: filter.id, value: filter.name })}
          >
            ✏️ Edit
          </Button>
        )}

        <Button
          variant="link"
          className="p-0 text-danger text-decoration-none ms-2"
          aria-label={`Delete ${filter.name}`}
          onClick={async () => {
            const result = await Swal.fire({
              icon: 'warning',
              title: 'Delete Filter',
              html: `Delete <strong>${filter.name}</strong>?<br><small class="text-muted">This cannot be undone.</small>`,
              showCancelButton: true,
              confirmButtonText: 'Yes, delete it',
              cancelButtonText: 'Cancel',
              confirmButtonColor: '#dc3545',
              cancelButtonColor: '#6c757d',
              reverseButtons: true,
            });
            if (!result.isConfirmed) return;
            onDeleteFilter(filter.id);
          }}
        >
          🗑️ Delete
        </Button>
      </div>
    </li>
  );
};
