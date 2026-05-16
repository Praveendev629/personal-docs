import React, { useState } from "react";
import { useListDropboxFiles, getListDropboxFilesQueryKey, DropboxFile } from "@workspace/api-client-react";
import { formatBytes, formatDate } from "@/lib/format";
import { useDocstoreActions } from "@/hooks/use-docstore";

import { 
  FileText, File, FileCode,
  FileArchive, FileSpreadsheet, FileVideo, FileAudio,
  MoreVertical, Download, Trash2, FolderOpen, Search, X
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { UploadFab } from "@/components/upload-fab";

function getFileIcon(filename: string) {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'pdf': return <FileText className="h-6 w-6 text-red-500" />;
    case 'doc':
    case 'docx': return <FileText className="h-6 w-6 text-blue-500" />;
    case 'xls':
    case 'xlsx':
    case 'csv': return <FileSpreadsheet className="h-6 w-6 text-green-500" />;
    case 'zip':
    case 'tar':
    case 'rar': return <FileArchive className="h-6 w-6 text-orange-500" />;
    case 'txt':
    case 'md': return <FileCode className="h-6 w-6 text-slate-500" />;
    case 'mp4':
    case 'mov': return <FileVideo className="h-6 w-6 text-purple-500" />;
    case 'mp3':
    case 'wav': return <FileAudio className="h-6 w-6 text-yellow-500" />;
    default: return <File className="h-6 w-6 text-muted-foreground" />;
  }
}

function DocumentCard({ file, onDownload, onDelete }: { file: DropboxFile, onDownload: (f: DropboxFile) => void, onDelete: (f: DropboxFile) => void }) {
  return (
    <div className="flex items-center gap-4 p-4 bg-card rounded-xl border shadow-sm hover-elevate transition-all group">
      <div className="flex-shrink-0 w-12 h-12 bg-muted rounded-lg flex items-center justify-center">
        {file.type === 'folder' ? <FolderOpen className="h-6 w-6 text-primary" /> : getFileIcon(file.name)}
      </div>
      <div className="flex-1 min-w-0 flex flex-col justify-center" onClick={() => file.type !== 'folder' && onDownload(file)}>
        <h3 className="font-medium text-sm truncate text-foreground">
          {file.name}
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5 flex gap-2">
          <span>{formatDate(file.client_modified || file.server_modified)}</span>
          {file.size ? (
            <>
              <span>•</span>
              <span>{formatBytes(file.size)}</span>
            </>
          ) : null}
        </p>
      </div>
      <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 md:opacity-100 transition-opacity">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full h-8 w-8">
              <MoreVertical className="h-4 w-4 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => onDownload(file)}>
              <Download className="mr-2 h-4 w-4" />
              <span>Download</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onDelete(file)} className="text-destructive focus:bg-destructive/10">
              <Trash2 className="mr-2 h-4 w-4" />
              <span>Delete</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

export default function DocumentsPage() {
  const { data, isLoading } = useListDropboxFiles(
    { type: "documents" },
    { query: { queryKey: getListDropboxFilesQueryKey({ type: "documents" }) } }
  );
  
  const { handleDownload, handleDelete } = useDocstoreActions();
  const [query, setQuery] = useState("");

  const filtered = (data?.files ?? []).filter(f =>
    f.name.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="flex-1 w-full max-w-3xl mx-auto px-4 py-6 md:py-8 space-y-6">
      <header className="mb-4">
        <h1 className="text-3xl font-semibold tracking-tight">Documents</h1>
        <p className="text-muted-foreground mt-1">Your personal files and archives.</p>
      </header>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          data-testid="input-search-documents"
          type="search"
          placeholder="Search documents..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          className="pl-9 pr-9 rounded-xl"
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            data-testid="button-clear-search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="space-y-3">
        {isLoading && (
          <>
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="flex items-center gap-4 p-4 border rounded-xl">
                <Skeleton className="h-12 w-12 rounded-lg" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </>
        )}

        {!isLoading && data?.files && data.files.length === 0 && (
          <div className="text-center py-20 px-4 border border-dashed rounded-2xl bg-muted/20">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <FileText className="h-8 w-8 text-muted-foreground/50" />
            </div>
            <h3 className="text-lg font-medium text-foreground mb-1">No documents yet</h3>
            <p className="text-sm text-muted-foreground max-w-xs mx-auto mb-6">
              Upload your first document using the + button below.
            </p>
          </div>
        )}

        {!isLoading && data?.files && data.files.length > 0 && filtered.length === 0 && (
          <div className="text-center py-16 px-4 border border-dashed rounded-2xl bg-muted/20">
            <div className="w-14 h-14 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
              <Search className="h-6 w-6 text-muted-foreground/50" />
            </div>
            <h3 className="text-base font-medium text-foreground mb-1">No results for "{query}"</h3>
            <p className="text-sm text-muted-foreground">Try a different search term.</p>
          </div>
        )}

        {!isLoading && filtered.map(file => (
          <DocumentCard 
            key={file.id} 
            file={file} 
            onDownload={handleDownload}
            onDelete={handleDelete}
          />
        ))}
      </div>

      <UploadFab />
    </div>
  );
}
