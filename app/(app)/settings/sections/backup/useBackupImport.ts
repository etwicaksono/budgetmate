import React, { useRef, useState } from 'react';
import Swal from 'sweetalert2';
import { backupService } from '@/services/backupService';
import type { ImportMode, ValidateResponse } from '@/types/backup.types';
import { useAuth } from '@/context/AuthContext';
import { logError } from '@/lib/logger';
import { buildImportSuccessHtml } from '@/lib/backup/importSummary';

export function useBackupImport() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();
  const [isImporting, setIsImporting] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileValidation, setFileValidation] = useState<ValidateResponse | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [importProgress, setImportProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const fileSelection = useRef(0);

  // Handle file selection
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const selection = ++fileSelection.current;
    setSelectedFile(file);
    setFileValidation(null);
    setImportProgress(0);

    // Validate file
    try {
      const validation = await backupService.validateBackupFile(file);
      if (selection !== fileSelection.current) return;
      setFileValidation(validation);

      if (!validation.valid) {
        await Swal.fire({
          icon: 'error',
          title: 'Invalid File',
          text: validation.error || 'The selected file is not a valid backup.',
          confirmButtonColor: '#dc3545',
        });
      }
    } catch (error) {
      if (selection !== fileSelection.current) return;
      logError('Failed to validate backup file:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to validate backup file.';
      setFileValidation({ valid: false, error: errorMessage });
      await Swal.fire({
        icon: 'error',
        title: 'Validation Failed',
        text: errorMessage,
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false,
      });
    }
  };

  // Handle import
  const handleImport = async () => {
    if (!selectedFile || !fileValidation?.valid) return;

    // Check if backup belongs to a different account
    const backupEmail = fileValidation.details?.user.email;
    const currentUserEmail = user?.email;
    const isDifferentAccount = backupEmail && currentUserEmail && backupEmail !== currentUserEmail;

    // If different account, handle based on import mode
    if (isDifferentAccount) {
      if (importMode === 'merge') {
        // Merge mode with a different account is not allowed — block entirely
        await Swal.fire({
          icon: 'error',
          title: 'Merge Not Allowed',
          html: `<p>This backup file belongs to <strong>${backupEmail}</strong>, but your current account is <strong>${currentUserEmail}</strong>.</p><p>Merge mode can only be used with your own backup file. Use <strong>Replace</strong> mode if you want to restore data from another account.</p>`,
          confirmButtonColor: '#dc3545',
          confirmButtonText: 'OK',
        });
        return;
      }

      // Replace mode with different account — warn but allow
      const ownershipWarning = await Swal.fire({
        icon: 'warning',
        title: 'Different Account Detected',
        html: `<p>This backup file belongs to <strong>${backupEmail}</strong>.</p><p>Your current account is <strong>${currentUserEmail}</strong>.</p><p><strong>Replace mode will delete all your existing data and restore from this backup.</strong> Are you sure you want to continue?</p>`,
        showCancelButton: true,
        confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Yes, Replace All Data',
        cancelButtonText: 'Cancel',
      });

      if (!ownershipWarning.isConfirmed) return;
    }

    // Confirm action (especially for replace mode)
    const confirmResult = await Swal.fire({
      icon: 'warning',
      title: importMode === 'replace' ? 'Replace All Data?' : 'Merge Data?',
      html:
        importMode === 'replace'
          ? '<p><strong>Warning:</strong> This will delete all your existing data!</p><p>Make sure you have a backup before proceeding.</p>'
          : '<p>This will add imported data while keeping your existing data.</p>',
      showCancelButton: true,
      confirmButtonColor: importMode === 'replace' ? '#dc3545' : '#28a745',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Yes, Continue',
      cancelButtonText: 'Cancel',
    });

    if (!confirmResult.isConfirmed) return;

    setIsImporting(true);
    setImportProgress(0);

    try {
      const result = await backupService.importData(
        selectedFile,
        importMode,
        (progress, step) => {
          setIsUploading(step === 'upload');
          setImportProgress(progress);
        }
      );

      setImportProgress(100);

      // Show success message
      const successResult = await Swal.fire({
        icon: 'success',
        title: 'Import Successful',
        html: buildImportSuccessHtml(result, importMode),
        confirmButtonColor: '#28a745',
        confirmButtonText: 'Go to Dashboard',
      });

      // Reset state
      setSelectedFile(null);
      setFileValidation(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      // Only redirect if user clicked the confirm button
      if (successResult.isConfirmed) {
        window.location.href = '/dashboard';
      }
    } catch (error: unknown) {
      setImportProgress(0);
      logError('Import error:', error);

      const errorMessage = error instanceof Error ? error.message : 'Failed to import data';

      await Swal.fire({
        icon: 'error',
        title: 'Import Failed',
        text: errorMessage,
        confirmButtonColor: '#dc3545',
      });
    } finally {
      setIsUploading(false);
      setIsImporting(false);
    }
  };

  // Clear selected file
  const clearSelectedFile = () => {
    fileSelection.current++;
    setSelectedFile(null);
    setFileValidation(null);
    setImportProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return {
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
  };
}
