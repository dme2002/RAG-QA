import { useState, useRef, useEffect } from 'react';
import { Send, Plus, Loader2, ThumbsUp, ThumbsDown, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatDate } from '@/lib/utils';
import { useChat } from '@/hooks/useChat';
import { ChatMessage } from '@/types';
import ReactMarkdown from 'react-markdown';

interface ChatInterfaceProps {
  sessionId?: string;
  onNewSession: () => void;
  selectedDocuments: string[];
}

export function ChatInterface({ sessionId, onNewSession, selectedDocuments }: ChatInterfaceProps) {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const { messages, isLoading, isSending, sendMessage, addFeedback } = useChat(sessionId);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isSending) return;

    const message = input.trim();
    setInput('');
    await sendMessage(message, selectedDocuments.length > 0 ? selectedDocuments : undefined);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <ScrollArea className="flex-1 px-4">
        <div className="space-y-6 py-4 max-w-3xl mx-auto">
          {!sessionId ? (
            <EmptyState onNewSession={onNewSession} />
          ) : messages.length === 0 && !isLoading ? (
            <WelcomeState />
          ) : (
            messages.map((message, index) => (
              <MessageItem
                key={message.id}
                message={message}
                isLast={index === messages.length - 1}
                onFeedback={addFeedback}
              />
            ))
          )}
          
          {isSending && (
            <div className="flex gap-3">
              <Avatar className="h-8 w-8 bg-primary">
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                  AI
                </AvatarFallback>
              </Avatar>
              <div className="flex items-center gap-1 mt-2">
                <div className="loading-dot h-2 w-2 bg-muted-foreground rounded-full" />
                <div className="loading-dot h-2 w-2 bg-muted-foreground rounded-full" />
                <div className="loading-dot h-2 w-2 bg-muted-foreground rounded-full" />
              </div>
            </div>
          )}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>

      {/* Input */}
      {sessionId && (
        <div className="border-t bg-background p-4">
          <div className="max-w-3xl mx-auto">
            {selectedDocuments.length > 0 && (
              <div className="flex gap-2 mb-2 flex-wrap">
                <span className="text-xs text-muted-foreground">Using documents:</span>
                {selectedDocuments.map((id) => (
                  <Badge key={id} variant="secondary" className="text-xs">
                    <FileText className="h-3 w-3 mr-1" />
                    Doc
                  </Badge>
                ))}
              </div>
            )}
            <form onSubmit={handleSubmit} className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question about your documents..."
                disabled={isSending}
                className="flex-1"
              />
              <Button type="submit" disabled={!input.trim() || isSending}>
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function MessageItem({
  message,
  isLast,
  onFeedback,
}: {
  message: ChatMessage;
  isLast: boolean;
  onFeedback: (messageId: string, feedback: 'like' | 'dislike') => void;
}) {
  const isUser = message.role === 'user';

  return (
    <div className={cn('flex gap-3', isUser ? 'flex-row-reverse' : '')}>
      <Avatar className={cn('h-8 w-8', isUser ? 'bg-secondary' : 'bg-primary')}>
        <AvatarFallback
          className={cn(
            'text-xs',
            isUser ? 'bg-secondary text-secondary-foreground' : 'bg-primary text-primary-foreground'
          )}
        >
          {isUser ? 'You' : 'AI'}
        </AvatarFallback>
      </Avatar>

      <div className={cn('flex-1 space-y-2', isUser ? 'text-right' : '')}>
        <div
          className={cn(
            'inline-block rounded-lg px-4 py-2 text-left',
            isUser
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted'
          )}
        >
          {isUser ? (
            <p className="text-sm">{message.content}</p>
          ) : (
            <div className="markdown prose prose-sm max-w-none">
              <ReactMarkdown>{message.content}</ReactMarkdown>
            </div>
          )}
        </div>

        {/* Sources */}
        {!isUser && message.sources && message.sources.length > 0 && (
          <div className="text-left">
            <p className="text-xs text-muted-foreground mb-1">Sources:</p>
            <div className="flex gap-2 flex-wrap">
              {message.sources.map((source, idx) => (
                <Badge key={idx} variant="outline" className="text-xs">
                  <FileText className="h-3 w-3 mr-1" />
                  {source.documentName} [{source.chunkIndex + 1}]
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Metadata & Feedback */}
        {!isUser && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{formatDate(message.createdAt)}</span>
            {message.metadata?.processingTime && (
              <span>• {message.metadata.processingTime}ms</span>
            )}
            {message.metadata?.isCached && <Badge variant="secondary">Cached</Badge>}
            
            {isLast && (
              <div className="flex gap-1 ml-auto">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => onFeedback(message.id, 'like')}
                >
                  <ThumbsUp
                    className={cn(
                      'h-3 w-3',
                      message.feedback === 'like' && 'fill-current'
                    )}
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => onFeedback(message.id, 'dislike')}
                >
                  <ThumbsDown
                    className={cn(
                      'h-3 w-3',
                      message.feedback === 'dislike' && 'fill-current'
                    )}
                  />
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyState({ onNewSession }: { onNewSession: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-full py-20 text-center">
      <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
        <MessageSquare className="h-6 w-6 text-primary" />
      </div>
      <h3 className="text-lg font-semibold mb-2">No chat selected</h3>
      <p className="text-muted-foreground mb-4 max-w-sm">
        Start a new conversation or select an existing one from the sidebar.
      </p>
      <Button onClick={onNewSession}>
        <Plus className="h-4 w-4 mr-2" />
        New Chat
      </Button>
    </div>
  );
}

function WelcomeState() {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
        <MessageSquare className="h-8 w-8 text-primary" />
      </div>
      <h3 className="text-xl font-semibold mb-2">How can I help you today?</h3>
      <p className="text-muted-foreground max-w-md">
        Ask me anything about your uploaded documents. I'll search through them and provide
        accurate answers based on the content.
      </p>
    </div>
  );
}

import { MessageSquare } from 'lucide-react';