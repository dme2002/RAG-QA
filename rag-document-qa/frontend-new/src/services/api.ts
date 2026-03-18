import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { toast } from 'sonner';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api/v1';

class ApiService {
  private client: AxiosInstance;
  private getToken: (() => Promise<string | null>) | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor: Inyecta el token de Clerk o aborta si no está listo
    this.client.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        // Bloqueo 1: Si no hay función para obtener el token, cancelamos la petición
        if (!this.getToken) {
          throw new axios.Cancel('Esperando inicialización de Clerk...');
        }

        try {
          const token = await this.getToken();
          // Bloqueo 2: Si la función no devuelve un token válido, cancelamos
          if (!token) {
            throw new axios.Cancel('Token de sesión no disponible aún...');
          }
          
          config.headers.Authorization = `Bearer ${token}`;
        } catch (error) {
          // Si el error no es nuestra cancelación intencional, lo logueamos
          if (!axios.isCancel(error)) {
            console.error('Error obteniendo el token de Clerk:', error);
          }
          throw error;
        }
        
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor: Manejo de errores global y tipado seguro
    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => {
        // Ignoramos silenciosamente las cancelaciones intencionales que hicimos arriba
        if (axios.isCancel(error)) {
           return new Promise(() => {}); 
        }

        const status = error.response?.status ?? 0;
        const message = (error.response?.data as any)?.message || error.message;

        if (status === 401) {
          // SILENCIADOR DE CONSOLA PARA 401 QUE LOGREN PASAR:
          return new Promise(() => {}); 
        } else if (status === 404) {
          console.error(`Error 404: La ruta [${error.config?.method?.toUpperCase()}] ${error.config?.url} no existe.`);
        } else if (status === 429) {
          toast.error('Demasiadas peticiones. Intenta más tarde.');
        } else if (status >= 500) {
          toast.error('Error en el servidor. Revisa los logs del backend.');
        } else if (status > 0) {
          toast.error(message);
        } else {
          console.error('Error de red: No se pudo conectar con el servidor.');
        }

        return Promise.reject(error);
      }
    );
  }

  setTokenGetter(getTokenFn: () => Promise<string | null>) {
    this.getToken = getTokenFn;
  }

  // --- Auth ---
  async syncUser() {
    return (await this.client.post('/auth/sync')).data;
  }

  // --- Documents ---
  async getDocuments(params?: { page?: number; limit?: number; search?: string; status?: string }) {
    return (await this.client.get('/documents', { params })).data;
  }

  async uploadDocument(file: File, onProgress?: (progress: number) => void) {
    const formData = new FormData();
    formData.append('file', file);

    return (await this.client.post('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(progress);
        }
      },
    })).data;
  }

  async deleteDocument(id: string) {
    await this.client.delete(`/documents/${id}`);
  }

  async getDocumentStats() {
    return (await this.client.get('/documents/stats')).data;
  }

  // --- Chat Sessions ---
  async getSessions(params?: { page?: number; limit?: number }) {
    return (await this.client.get('/chat/sessions', { params })).data;
  }

  async createSession(data: { title?: string; documentIds?: string[] }) {
    return (await this.client.post('/chat/sessions', data)).data;
  }

  async getSession(id: string) {
    return (await this.client.get(`/chat/sessions/${id}`)).data;
  }

  async deleteSession(id: string) {
    await this.client.delete(`/chat/sessions/${id}`);
  }

  // --- Chat Messages ---
  async getMessages(sessionId: string, params?: { page?: number; limit?: number }) {
    return (await this.client.get(`/chat/sessions/${sessionId}/messages`, { params })).data;
  }

  async sendMessage(sessionId: string, content: string, documentIds?: string[]) {
    return (await this.client.post(`/chat/sessions/${sessionId}/messages`, {
      content,
      documentIds,
    })).data;
  }

  async addFeedback(messageId: string, feedback: 'like' | 'dislike', comment?: string) {
    return (await this.client.post(`/chat/messages/${messageId}/feedback`, {
      feedback,
      comment,
    })).data;
  }

  // --- User ---
  async getCurrentUser() {
    return (await this.client.get('/users/me')).data;
  }
}

export const apiService = new ApiService();

export const useApi = () => {
  const { getToken, isLoaded, isSignedIn } = useAuth();

  // Actualizamos el getter solo si Clerk ya está listo
  if (isLoaded && isSignedIn) {
    apiService.setTokenGetter(getToken);
  }

  return apiService;
};