import { useState } from 'react';
import { FileText, Trash2, RefreshCw, Search, FileUp, Loader2, MoreVertical, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn, formatFileSize, formatDate } from '@/lib/utils';
import { Document } from '@/types';

interface DocumentListProps {
  documents: Document[];
  isLoading: boolean;
  selectedIds: string[];
  onSelect: (id: string) => void;
  onSelectAll: () => void;
  onDelete: (id: string, name: string) => void;
  onRefresh: () => void;
}

export function DocumentList({
  documents,
  isLoading,
  selectedIds,
  onSelect,
  onSelectAll,
  onDelete,
  onRefresh,
}: DocumentListProps) {
  const [search, setSearch] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [documentToDelete, setDocumentToDelete] = useState<{ id: string; name: string } | null>(null);

  // 🛡️ CAMBIO CLAVE 1: Validación de Array para evitar el crash .filter()
  const filteredDocuments = Array.isArray(documents)
    ? documents.filter((doc) =>
        doc.originalName.toLowerCase().includes(search.toLowerCase())
      )
    : [];

  const handleDelete = (id: string, name: string) => {
    setDocumentToDelete({ id, name });
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (documentToDelete) {
      onDelete(documentToDelete.id, documentToDelete.name);
      setDeleteDialogOpen(false);
      setDocumentToDelete(null);
    }
  };

  const getStatusBadge = (status: Document['status']) => {
    switch (status) {
      case 'completed':
        return <Badge variant="success">Ready</Badge>;
      case 'processing':
        return (
          <Badge variant="warning" className="gap-1">
            <Loader2 className="h-3 w-3 animate-spin" />
            Processing
          </Badge>
        );
      case 'pending':
        return <Badge variant="secondary">Pending</Badge>;
      case 'failed':
        return <Badge variant="destructive">Failed</Badge>;
      default:
        return null;
    }
  };

  const getFileIcon = (fileType: string) => {
    switch (fileType) {
      case 'pdf':
        return <FileText className="h-5 w-5 text-red-500" />;
      case 'docx':
        return <FileText className="h-5 w-5 text-blue-500" />;
      case 'txt':
        return <FileText className="h-5 w-5 text-gray-500" />;
      default:
        return <FileText className="h-5 w-5" />;
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search documents..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button variant="outline" size="icon" onClick={onRefresh}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 text-sm">
            <Checkbox
              // 🛡️ CAMBIO CLAVE 2: Validación de Array en el Checkbox global
              checked={Array.isArray(documents) && documents.length > 0 && selectedIds.length === documents.length}
              onCheckedChange={onSelectAll}
            />
            <span className="text-muted-foreground">
              {selectedIds.length} selected
            </span>
          </div>
        )}
      </div>

      {/* Document List */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))
          ) : filteredDocuments.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <FileUp className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium mb-1">No documents yet</p>
              <p className="text-sm">Upload your first document to get started</p>
            </div>
          ) : (
            filteredDocuments.map((document) => (
              <DocumentItem
                key={document.id}
                document={document}
                isSelected={selectedIds.includes(document.id)}
                onSelect={() => onSelect(document.id)}
                onDelete={() => handleDelete(document.id, document.originalName)}
                statusBadge={getStatusBadge(document.status)}
                fileIcon={getFileIcon(document.fileType)}
              />
            ))
          )}
        </div>
      </ScrollArea>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Document</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{documentToDelete?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DocumentItem({
  document,
  isSelected,
  onSelect,
  onDelete,
  statusBadge,
  fileIcon,
}: {
  document: Document;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  statusBadge: React.ReactNode;
  fileIcon: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'group flex items-center gap-3 p-3 rounded-lg border transition-colors',
        isSelected
          ? 'border-primary bg-primary/5'
          : 'border-transparent hover:bg-accent'
      )}
    >
      <Checkbox checked={isSelected} onCheckedChange={onSelect} />
      
      <div className="shrink-0">{fileIcon}</div>
      
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{document.originalName}</p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{formatFileSize(document.fileSize)}</span>
          <span>•</span>
          <span>{formatDate(document.createdAt)}</span>
          {document.pageCount && (
            <>
              <span>•</span>
              <span>{document.pageCount} pages</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {statusBadge}
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem>
              <Download className="h-4 w-4 mr-2" />
              Download
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDelete} className="text-destructive">
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}