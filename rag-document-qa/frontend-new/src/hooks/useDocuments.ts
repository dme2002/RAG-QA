import { useState, useEffect, useCallback } from 'react';
import { useApi } from '@/services/api';
import { Document, DocumentStats } from '@/types';
import { toast } from 'sonner';
import { useAuth } from '@clerk/clerk-react'; // Importación necesaria

export const useDocuments = () => {
  const api = useApi();
  const { isLoaded, isSignedIn } = useAuth(); // Monitor de estado de Clerk
  const [documents, setDocuments] = useState<Document[]>([]);
  const [stats, setStats] = useState<DocumentStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});

  const fetchDocuments = useCallback(async () => {
  if (!isLoaded || !isSignedIn || !(api as any).getToken) return;

  try {
    const data = await api.getDocuments();
    setDocuments(Array.isArray(data) ? data : (data.documents || []));
  } catch (error: any) {
    if (error.response?.status !== 401) {
       console.error("Error cargando documentos:", error);
    }
  }
}, [api, isLoaded, isSignedIn]);

  const fetchStats = useCallback(async () => {
    if (!isLoaded || !isSignedIn) return;

    try {
      const data = await api.getDocumentStats();
      setStats(data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }, [api, isLoaded, isSignedIn]);

  const uploadDocument = useCallback(async (file: File) => {
    if (!isSignedIn) return;
    
    setIsUploading(true);
    setUploadProgress((prev) => ({ ...prev, [file.name]: 0 }));
    
    try {
      const response = await api.uploadDocument(file, (progress) => {
        setUploadProgress((prev) => ({ ...prev, [file.name]: progress }));
      });
      
      toast.success(`"${file.name}" uploaded successfully`);
      await fetchDocuments();
      await fetchStats();
      return response;
    } catch (error) {
      toast.error(`Failed to upload "${file.name}"`);
    } finally {
      setIsUploading(false);
      setUploadProgress((prev) => {
        const newProgress = { ...prev };
        delete newProgress[file.name];
        return newProgress;
      });
    }
  }, [api, isSignedIn, fetchDocuments, fetchStats]);

  const deleteDocument = useCallback(async (id: string, name: string) => {
    if (!isSignedIn) return;
    
    try {
      await api.deleteDocument(id);
      toast.success(`"${name}" deleted successfully`);
      await fetchDocuments();
      await fetchStats();
    } catch (error) {
      toast.error(`Failed to delete "${name}"`);
    }
  }, [api, isSignedIn, fetchDocuments, fetchStats]);

  // Los efectos ahora dependen de fetchDocuments/fetchStats, 
  // que a su vez dependen de isSignedIn.
  useEffect(() => {
    fetchDocuments();
    fetchStats();
  }, [fetchDocuments, fetchStats]);

  return {
    documents,
    stats,
    isLoading,
    isUploading,
    uploadProgress,
    fetchDocuments,
    fetchStats,
    uploadDocument,
    deleteDocument,
  };
};