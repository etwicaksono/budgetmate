import React from 'react';
import { Button, Modal } from 'react-bootstrap';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';

import { SortableFilterItem } from './SortableFilterItem';
import type { RenameState, SetRenameState, RenameFilterHandler } from './types';
import type { SavedFilter } from '@/services/savedFilterService';

interface ManageFiltersModalProps {
  show: boolean;
  onHide: () => void;
  savedFilters: SavedFilter[];
  renameState: RenameState;
  setRenameState: SetRenameState;
  onRenameFilter: RenameFilterHandler;
  onDeleteFilter: (id: string) => void;
  onReorderFilter: (newOrderIds: string[]) => void;
}

export const ManageFiltersModal: React.FC<ManageFiltersModalProps> = ({
  show,
  onHide,
  savedFilters,
  renameState,
  setRenameState,
  onRenameFilter,
  onDeleteFilter,
  onReorderFilter,
}) => {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = savedFilters.findIndex((f) => f.id === active.id);
      const newIndex = savedFilters.findIndex((f) => f.id === over.id);
      const newOrderIds = arrayMove(savedFilters, oldIndex, newIndex).map(f => f.id);
      onReorderFilter(newOrderIds);
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Modal.Header closeButton>
        <Modal.Title>Manage Saved Filters</Modal.Title>
      </Modal.Header>
      <Modal.Body className="p-0">
        {savedFilters.length === 0 ? (
          <div className="p-4 text-center text-muted">No saved filters.</div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={savedFilters.map((f) => f.id)}
              strategy={verticalListSortingStrategy}
            >
              <ul className="list-group list-group-flush">
                {savedFilters.map((filter) => (
                  <SortableFilterItem
                    key={filter.id}
                    filter={filter}
                    renameState={renameState}
                    setRenameState={setRenameState}
                    onRenameFilter={onRenameFilter}
                    onDeleteFilter={onDeleteFilter}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
};
