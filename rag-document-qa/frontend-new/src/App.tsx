import { useState, useEffect } from 'react';
import { useUser, SignedIn, SignedOut, SignIn, useAuth } from '@clerk/clerk-react';
import { Loader2 } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { ChatSidebar } from '@/components/chat/ChatSidebar';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { DocumentList } from '@/components/documents/DocumentList';
import { DocumentUpload } from '@/components/documents/DocumentUpload';
import { DocumentStats } from '@/components/documents/DocumentStats';
import { useDocuments } from '@/hooks/useDocuments';
import { useChat } from '@/hooks/useChat';
import { useApi } from '@/services/api'; // Cambiado de apiService a useApi
import { toast } from 'sonner';
import { Tabs, TabsContent } from '@/components/ui/tabs';

// 1. Extraemos el contenido principal a un componente hijo.
// Esto garantiza que useDocuments y useChat solo se activen cuando el usuario esté autenticado.
function MainContent() {
  const { user } = useUser();
  const api = useApi();
  const [activeTab, setActiveTab] = useState<'chat' | 'documents'>('chat');
  const [currentSessionId, setCurrentSessionId] = useState<string | undefined>();
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([]);

  const {
    documents,
    stats,
    isLoading: documentsLoading,
    isUploading,
    uploadProgress,
    fetchDocuments,
    uploadDocument,
    deleteDocument,
  } = useDocuments();

  const {
    sessions,
    isLoading: sessionsLoading,
    createSession,
    deleteSession,
  } = useChat();

  // Sync user con validación de existencia
  useEffect(() => {
    if (user) {
      api.syncUser().catch((err) => {
        if (err.response?.status !== 404) {
          console.error("Error sincronizando:", err);
        }
      });
    }
  }, [user, api]);

  const handleNewSession = async () => {
    try {
      const session = await createSession({
        title: 'New Chat',
        documentIds: selectedDocuments.length > 0 ? selectedDocuments : undefined,
      });
      setCurrentSessionId(session.id);
      setActiveTab('chat');
    } catch (error) {
      toast.error('Failed to create new chat');
    }
  };

  const handleSelectSession = (sessionId: string) => setCurrentSessionId(sessionId);

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await deleteSession(sessionId);
      if (currentSessionId === sessionId) setCurrentSessionId(undefined);
    } catch (error) {
      toast.error('Failed to delete chat');
    }
  };

  const handleSelectDocument = (id: string) => {
    setSelectedDocuments((prev) =>
      prev.includes(id) ? prev.filter((docId) => docId !== id) : [...prev, id]
    );
  };

  const handleSelectAllDocuments = () => {
    if (selectedDocuments.length === documents.length) {
      setSelectedDocuments([]);
    } else {
      setSelectedDocuments(documents.map((d) => d.id));
    }
  };

  return (
    <>
      <Header activeTab={activeTab} onTabChange={setActiveTab} />
      <Tabs value={activeTab} className="flex-1 overflow-hidden">
        <TabsContent value="chat" className="h-full m-0">
          <div className="flex h-full">
            <div className="w-64 hidden md:block">
              <ChatSidebar
                sessions={sessions}
                currentSessionId={currentSessionId}
                isLoading={sessionsLoading}
                onSelectSession={handleSelectSession}
                onNewSession={handleNewSession}
                onDeleteSession={handleDeleteSession}
              />
            </div>
            <div className="flex-1">
              <ChatInterface
                sessionId={currentSessionId}
                onNewSession={handleNewSession}
                selectedDocuments={selectedDocuments}
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="documents" className="h-full m-0 overflow-auto">
          <div className="max-w-6xl mx-auto p-6 space-y-6">
            <div>
              <h1 className="text-2xl font-bold mb-2">Documents</h1>
              <p className="text-muted-foreground">
                Upload and manage your documents for AI-powered Q&A
              </p>
            </div>
            <DocumentStats stats={stats} isLoading={documentsLoading} />
            <DocumentUpload
              onUpload={uploadDocument}
              isUploading={isUploading}
              uploadProgress={uploadProgress}
            />
            <DocumentList
              documents={documents}
              isLoading={documentsLoading}
              selectedIds={selectedDocuments}
              onSelect={handleSelectDocument}
              onSelectAll={handleSelectAllDocuments}
              onDelete={deleteDocument}
              onRefresh={fetchDocuments}
            />
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}

// Componente App principal limpio
function App() {
  const { isLoaded } = useUser();

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background">
      <SignedIn>
        <MainContent />
      </SignedIn>

      <SignedOut>
        <div className="flex items-center justify-center h-screen bg-muted/30">
          <div className="text-center">
            <h1 className="text-3xl font-bold mb-2">RAG Document Q&A</h1>
            <p className="text-muted-foreground mb-8">
              AI-powered document analysis and Q&A platform
            </p>
            <SignIn routing="hash" />
          </div>
        </div>
      </SignedOut>
    </div>
  );
}

export default App;