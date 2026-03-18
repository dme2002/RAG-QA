import { useState, useCallback, useEffect } from 'react';
import { useApi } from '@/services/api';
import { ChatSession, ChatMessage, SendMessageResponse } from '@/types';
import { toast } from 'sonner';
import { useAuth } from '@clerk/clerk-react';

export const useChat = (sessionId?: string) => {
  const api = useApi();
  const { isLoaded, isSignedIn } = useAuth();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentSession, setCurrentSession] = useState<ChatSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);

const fetchSessions = useCallback(async () => {
  // Verificamos no solo isSignedIn, sino que el api tenga el getter listo
  if (!isLoaded || !isSignedIn || !(api as any).getToken) return;

  try {
    const response = await api.getSessions();
    setSessions(response.sessions || []);
  } catch (error: any) {
    // Si el error es 401, lo silenciamos porque sabemos que es por la carga inicial
    if (error.response?.status !== 401) {
      console.error('Error fetching sessions:', error);
    }
  }
}, [api, isLoaded, isSignedIn]);

  const fetchMessages = useCallback(async (id: string) => {
    if (!isLoaded || !isSignedIn || !id) return;
    setIsLoading(true);
    try {
      const response = await api.getMessages(id);
      setMessages(response.messages || []);
      return response;
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setIsLoading(false);
    }
  }, [api, isLoaded, isSignedIn]);

  const createSession = useCallback(async (data: { title?: string; documentIds?: string[] }) => {
    if (!isSignedIn) return;
    try {
      const session = await api.createSession(data);
      setSessions((prev) => [session, ...prev]);
      toast.success('New chat created');
      return session;
    } catch (error) {
      toast.error('Failed to create chat');
    }
  }, [api, isSignedIn]);

  const sendMessage = useCallback(async (content: string, documentIds?: string[]) => {
    if (!sessionId || !isSignedIn) return;
    
    setIsSending(true);
    const tempId = `temp-${Date.now()}`;
    const tempUserMessage: ChatMessage = {
      id: tempId,
      sessionId,
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
    };
    
    setMessages((prev) => [...prev, tempUserMessage]);
    
    try {
      const response: SendMessageResponse = await api.sendMessage(sessionId, content, documentIds);
      await fetchMessages(sessionId);
      return response;
    } catch (error) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      toast.error('Failed to send message');
    } finally {
      setIsSending(false);
    }
  }, [api, sessionId, isSignedIn, fetchMessages]);

  // --- FUNCIÓN AGREGADA: deleteSession ---
  const deleteSession = useCallback(async (id: string) => {
    if (!isSignedIn) return;
    try {
      await api.deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      toast.success('Chat deleted');
    } catch (error) {
      toast.error('Failed to delete chat');
      console.error(error);
    }
  }, [api, isSignedIn]);

  // --- FUNCIÓN AGREGADA: addFeedback ---
  const addFeedback = useCallback(async (messageId: string, feedback: 'like' | 'dislike', comment?: string) => {
    if (!isSignedIn) return;
    try {
      await api.addFeedback(messageId, feedback, comment);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, feedback, feedbackComment: comment } : m
        )
      );
      toast.success('Feedback submitted');
    } catch (error) {
      toast.error('Failed to submit feedback');
    }
  }, [api, isSignedIn]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    if (sessionId) {
      fetchMessages(sessionId);
    }
  }, [sessionId, fetchMessages]);

  return {
    sessions,
    messages,
    currentSession,
    isLoading,
    isSending,
    fetchSessions,
    fetchMessages,
    createSession,
    sendMessage,
    deleteSession, // Ahora sí se exporta y App.tsx dejará de dar error
    addFeedback,
    setCurrentSession,
  };
};