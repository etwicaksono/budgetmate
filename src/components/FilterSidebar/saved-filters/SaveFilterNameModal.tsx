import React from 'react';
import { Form, Button, Modal } from 'react-bootstrap';

interface SaveFilterNameModalProps {
  show: boolean;
  onHide: () => void;
  title: React.ReactNode;
  placeholder: string;
  name: string;
  error: string | null;
  loading: boolean;
  /** Submit guard for the owning flow; mirrors the original handler checks. */
  canSubmit: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

/**
 * Controlled presentation of the shared save/update filter dialog. All state,
 * request handling and hide-reset semantics stay with the parent, which renders
 * one instance per flow so each keeps its own show/lifecycle.
 */
export const SaveFilterNameModal: React.FC<SaveFilterNameModalProps> = ({
  show,
  onHide,
  title,
  placeholder,
  name,
  error,
  loading,
  canSubmit,
  onChange,
  onSubmit,
}) => {
  return (
    <Modal show={show} onHide={onHide} centered size="sm">
      <Modal.Header closeButton>
        <Modal.Title style={{ fontSize: '16px', fontWeight: 600 }}>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form.Group>
          <Form.Label style={{ fontSize: '14px', fontWeight: 500 }}>Name</Form.Label>
          <Form.Control
            autoFocus
            type="text"
            placeholder={placeholder}
            value={name}
            isInvalid={!!error}
            onChange={(e) => {
              onChange(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && name.trim() && canSubmit) {
                onSubmit();
              }
            }}
          />
          {error && (
            <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
          )}
        </Form.Group>
      </Modal.Body>
      <Modal.Footer className="border-0 pt-0">
        <Button
          variant="primary"
          className="w-100"
          disabled={!name.trim() || loading}
          style={{ fontWeight: 500 }}
          onClick={() => {
            if (!name.trim() || !canSubmit) return;
            onSubmit();
          }}
        >
          {loading ? 'Saving…' : 'Save'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};
