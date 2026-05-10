// src/components/race/PhotoUploader.tsx
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Box, Typography, Paper, CircularProgress, Alert, Button } from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import ContentPasteIcon from '@mui/icons-material/ContentPaste';

interface PhotoUploaderProps {
  driverCode: string;
  onUploadComplete?: () => void;
}

const PhotoUploader: React.FC<PhotoUploaderProps> = ({ driverCode, onUploadComplete }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pasteSupported, setPasteSupported] = useState(true);
  const pasteInputRef = useRef<HTMLInputElement>(null);

  // Проверяем поддержку clipboard API
  useEffect(() => {
    setPasteSupported(!!navigator.clipboard?.read);
  }, []);

  const uploadPhoto = async (file: File) => {
    setUploading(true);
    setError(null);
    setSuccess(false);

    const formData = new FormData();
    formData.append('photo', file);
    formData.append('driverCode', driverCode);

    try {
      const response = await fetch('http://localhost:8000/api/upload-driver-photo', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (data.status === 'success') {
        setSuccess(true);
        if (onUploadComplete) onUploadComplete();
        setTimeout(() => setSuccess(false), 3000);
      } else {
        setError(data.message || 'Ошибка загрузки');
      }
    } catch (err) {
      setError('Ошибка соединения с сервером');
    } finally {
      setUploading(false);
    }
  };

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length === 0) return;

    const file = files[0];
    if (!file.type.startsWith('image/')) {
      setError('Пожалуйста, загрузите изображение');
      return;
    }

    await uploadPhoto(file);
  }, [driverCode]);

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (!file.type.startsWith('image/')) {
      setError('Пожалуйста, загрузите изображение');
      return;
    }

    await uploadPhoto(file);
  }, [driverCode]);

  // Обработка вставки из буфера обмена
  const handlePaste = useCallback(async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.indexOf('image') !== -1) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) {
          // Создаём файл с правильным расширением
          const ext = file.type.split('/')[1] || 'png';
          const fileName = `clipboard-${Date.now()}.${ext}`;
          const pastedFile = new File([file], fileName, { type: file.type });
          await uploadPhoto(pastedFile);
        }
        break;
      }
    }
  }, [driverCode]);

  return (
    <Paper
      variant="outlined"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onPaste={handlePaste}
      sx={{
        p: 2,
        textAlign: 'center',
        border: isDragging ? '2px dashed #e10600' : '1px solid #ddd',
        backgroundColor: isDragging ? 'rgba(225,6,0,0.05)' : '#fafafa',
        transition: 'all 0.2s',
        cursor: 'pointer'
      }}
      tabIndex={0}  // Чтобы компонент мог получать focus для paste
    >
      <input
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        id={`photo-upload-${driverCode}`}
        onChange={handleFileSelect}
      />
      <label htmlFor={`photo-upload-${driverCode}`}>
        <Button
          component="span"
          variant="outlined"
          startIcon={<CloudUploadIcon />}
          disabled={uploading}
          sx={{ mb: 1 }}
        >
          {uploading ? <CircularProgress size={20} /> : 'Загрузить фото'}
        </Button>
      </label>

      <Typography variant="caption" display="block" color="text.secondary" sx={{ mb: 0.5 }}>
        Или перетащите фото сюда
      </Typography>

      <Typography variant="caption" display="block" color="text.secondary">
        Или нажмите Ctrl+V для вставки из буфера обмена
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mt: 1 }} size="small">
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mt: 1 }} size="small">
          Фото загружено!
        </Alert>
      )}
    </Paper>
  );
};

export default PhotoUploader;