import React from 'react';
import { Alert, Button, Card, Form, ProgressBar } from 'react-bootstrap';
import { FaDatabase, FaUpload, FaCheckCircle, FaExclamationTriangle, FaTimes } from 'react-icons/fa';
import type { useBackupImport } from './useBackupImport';

type BackupImportCardProps = ReturnType<typeof useBackupImport>;

export function BackupImportCard({
  fileInputRef,
  isImporting,
  selectedFile,
  fileValidation,
  importMode,
  setImportMode,
  importProgress,
  isUploading,
  handleFileSelect,
  handleImport,
  clearSelectedFile,
}: BackupImportCardProps): React.ReactElement {
  return (
    <Card className="mb-4">
      <Card.Body className="p-4">
        <div className="d-flex gap-4">
          <div style={{ flexShrink: 0 }}>
            <FaUpload size={40} color="#10b981" />
          </div>
          <div style={{ flex: 1 }}>
            <h5 className="mb-3">Import Data</h5>
            <p className="text-muted mb-3">
              Restore your data from a previously exported backup file
            </p>

            {/* Import Mode Selection */}
            <div className="mb-4">
              <label className="form-label fw-bold">Import Mode:</label>
              <div className="d-flex gap-4">
                <Form.Check
                  type="radio"
                  id="mode-merge"
                  label="Merge (Keep existing data, add imported)"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  disabled={isImporting}
                />
                <Form.Check
                  type="radio"
                  id="mode-replace"
                  label="Replace (Delete all existing data)"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  disabled={isImporting}
                />
              </div>
            </div>

            {/* Warning for Replace mode */}
            {importMode === 'replace' && (
              <Alert variant="warning" className="d-flex align-items-start mb-3">
                <FaExclamationTriangle className="me-2 mt-1" />
                <div>
                  <strong>Warning:</strong> Replace mode will permanently delete all your existing data before importing.
                </div>
              </Alert>
            )}

            {/* File Input */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileSelect}
              className="d-none"
              disabled={isImporting}
            />

            {/* File Selection or Preview */}
            {!selectedFile ? (
              <Button
                variant="outline-primary"
                onClick={() => fileInputRef.current?.click()}
                disabled={isImporting}
              >
                <FaDatabase className="me-2" />
                Select Backup File
              </Button>
            ) : (
              <div className="border rounded p-3 bg-light mb-3">
                <div className="d-flex align-items-start justify-content-between">
                  <div className="d-flex align-items-start gap-3 flex-grow-1">
                    {fileValidation?.valid ? (
                      <FaCheckCircle size={24} color="#28a745" />
                    ) : (
                      <FaExclamationTriangle size={24} color="#dc3545" />
                    )}
                    <div className="flex-grow-1">
                      <p className="mb-1 fw-bold">{selectedFile.name}</p>
                      {fileValidation?.valid && fileValidation.details && (
                        <>
                          <p className="mb-1 text-muted small">
                            {fileValidation.details.fileSize} • Exported{' '}
                            {new Date(fileValidation.details.exportDate).toLocaleDateString()}
                          </p>
                          <p className="mb-1 text-muted small">
                            {fileValidation.details.totalRecords} records • User: {fileValidation.details.user.email}
                          </p>
                          <p className="mb-0 text-success small">
                            ✓ Valid backup file (v{fileValidation.details.version})
                          </p>
                        </>
                      )}
                      {!fileValidation?.valid && (
                        <p className="mb-0 text-danger small">{fileValidation?.error}</p>
                      )}
                    </div>
                  </div>
                  {!isImporting && (
                    <Button
                      variant="link"
                      size="sm"
                      className="text-danger p-0"
                      onClick={clearSelectedFile}
                    >
                      <FaTimes size={20} />
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Import Progress */}
            {isImporting && (
              <div className="mb-3">
                <ProgressBar
                  now={importProgress}
                  label={`${importProgress}%`}
                  animated
                  striped
                />
                <p className="text-muted small mt-2 mb-0">
                  {isUploading ? 'Uploading your backup...' : 'Importing your data...'} Please do not close this window.
                </p>
              </div>
            )}

            {/* Import Button */}
            {selectedFile && fileValidation?.valid && !isImporting && (
              <Button
                variant="success"
                onClick={handleImport}
                className="mt-2"
              >
                <FaUpload className="me-2" />
                Import Data
              </Button>
            )}
          </div>
        </div>
      </Card.Body>
    </Card>
  );
}
