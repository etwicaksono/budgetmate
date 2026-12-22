'use client';

import React, { useState } from 'react';
import { Row, Col, Card, Button, Alert } from 'react-bootstrap';
import { FaDatabase, FaDownload, FaInfoCircle } from 'react-icons/fa';
import { backupService } from '@/services/backupService';
import { logError } from '@/lib/logger';
import Swal from 'sweetalert2';
import { useBackupImport } from './backup/useBackupImport';
import { BackupImportCard } from './backup/BackupImportCard';

export function BackupSection(): React.ReactElement {
  const backupImport = useBackupImport();

  // Export state
  const [isExporting, setIsExporting] = useState(false);

  // Handle export
  const handleExport = async () => {
    setIsExporting(true);
    try {
      await backupService.exportData();

      await Swal.fire({
        icon: 'success',
        title: 'Export Successful',
        text: 'Your data has been exported successfully.',
        confirmButtonColor: '#28a745',
      });
    } catch (error) {
      logError('Export error:', error);
      await Swal.fire({
        icon: 'error',
        title: 'Export Failed',
        text: 'Failed to export data. Please try again.',
        confirmButtonColor: '#dc3545',
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      {/* Section Header */}
      <div className="mb-4">
        <h4 className="d-flex align-items-center gap-2 mb-2">
          <FaDatabase size={24} />
          Backup & Restore
        </h4>
        <p className="text-muted mb-0">Export your data for backup or restore from a previous backup</p>
      </div>

      {/* Info Banner */}
      <Alert variant="info" className="d-flex align-items-start mb-4">
        <FaInfoCircle className="me-2 mt-1" size={20} />
        <div>
          <strong>Regular backups protect your financial data</strong>
          <p className="mb-0 mt-1">Export your data weekly and store in multiple secure locations</p>
        </div>
      </Alert>

      {/* Export Section */}
      <Card className="mb-4">
        <Card.Body className="p-4">
          <div className="d-flex gap-4">
            <div style={{ flexShrink: 0 }}>
              <FaDownload size={40} color="#2563eb" />
            </div>
            <div style={{ flex: 1 }}>
              <h5 className="mb-3">Export Data</h5>
              <p className="text-muted mb-3">
                Download all your financial data as a JSON file for backup
              </p>
              <ul className="text-muted mb-4" style={{ fontSize: '0.9rem' }}>
                <li>Includes all accounts, transactions, and categories</li>
                <li>Preserves all relationships and settings</li>
                <li>Can be restored anytime</li>
              </ul>
              <Button
                variant="primary"
                onClick={handleExport}
                disabled={isExporting}
              >
                {isExporting ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <FaDownload className="me-2" />
                    Export Data
                  </>
                )}
              </Button>
            </div>
          </div>
        </Card.Body>
      </Card>

      {/* Import Section */}
      <BackupImportCard {...backupImport} />

      {/* Best Practices */}
      <Card className="border-primary">
        <Card.Body className="p-4 bg-light">
          <h5 className="mb-3 d-flex align-items-center gap-2">
            <FaInfoCircle color="#2563eb" />
            Backup Best Practices
          </h5>
          <Row>
            <Col md={6}>
              <ul className="text-muted mb-0">
                <li className="mb-2">Export your data regularly (weekly or monthly)</li>
                <li className="mb-2">Store backup files in multiple secure locations</li>
                <li>Test restore functionality periodically</li>
              </ul>
            </Col>
            <Col md={6}>
              <ul className="text-muted mb-0">
                <li className="mb-2">Keep multiple versions of backups</li>
                <li className="mb-2">Never share backup files publicly</li>
                <li>Use encryption for cloud storage</li>
              </ul>
            </Col>
          </Row>
        </Card.Body>
      </Card>
    </>
  );
}
