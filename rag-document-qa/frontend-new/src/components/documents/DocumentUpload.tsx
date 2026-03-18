import { useCallback, useState, forwardRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, X, Loader2 } from 'lucide-react';
import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { cn } from '@/lib/utils';

// --- Componente de Progreso Interno (para evitar errores de importación) ---
const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>
>(({ className, value, ...props }, ref) => (
  <ProgressPrimitive.Root
    ref={ref}
    className={cn(
      "relative h-2 w-full overflow-hidden rounded-full bg-secondary",
      className
    )}
    {...props}
  >
    <ProgressPrimitive.Indicator
      className="h-full w-full flex-1 bg-primary transition-all"
      style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
    />
  </ProgressPrimitive.Root>
));
Progress.displayName = "Progress";

// --- Props y Constantes ---
interface DocumentUploadProps {
  onUpload: (file: File) => void;
  isUploading: boolean;
  uploadProgress: Record<string, number>;
}

const ACCEPTED_TYPES = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'text/plain': ['.txt'],
};

const MAX_SIZE = 50 * 1024 * 1024; // 50MB

// --- Componente Principal ---
export function DocumentUpload({ onUpload, isUploading, uploadProgress }: DocumentUploadProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      acceptedFiles.forEach((file) => {
        onUpload(file);
      });
    },
    [onUpload]
  );

  const { getRootProps, getInputProps, isDragActive, fileRejections } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    maxSize: MAX_SIZE,
    multiple: true,
  });

  const getUploadingFiles = () => {
    return Object.entries(uploadProgress).map(([name, progress]) => ({
      name,
      progress,
    }));
  };

  return (
    <div className="space-y-4">
      {/* Zona de carga */}
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors',
          isDragActive
            ? 'border-primary bg-primary/5'
            : 'border-muted-foreground/25 hover:border-muted-foreground/50',
          isUploading && 'pointer-events-none opacity-50'
        )}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center gap-2">
          <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
            {isUploading ? (
              <Loader2 className="h-6 w-6 text-primary animate-spin" />
            ) : (
              <Upload className="h-6 w-6 text-primary" />
            )}
          </div>
          <div>
            <p className="text-sm font-medium">
              {isDragActive ? 'Suelta los archivos aquí' : 'Arrastra y suelta archivos aquí'}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              PDF, DOCX o TXT (Máx. 50MB)
            </p>
          </div>
        </div>
      </div>

      {/* Errores de archivos */}
      {fileRejections.length > 0 && (
        <div className="space-y-2">
          {fileRejections.map(({ file, errors }) => (
            <div
              key={file.name}
              className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm"
            >
              <X className="h-4 w-4" />
              <span className="truncate">
                {file.name}: {errors[0]?.message}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Lista de archivos subiendo */}
      {getUploadingFiles().length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-medium">Subiendo...</p>
          {getUploadingFiles().map(({ name, progress }) => (
            <div key={name} className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span className="truncate max-w-[200px]">{name}</span>
                </div>
                <span className="text-muted-foreground">{progress}%</span>
              </div>
              <Progress value={progress} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}