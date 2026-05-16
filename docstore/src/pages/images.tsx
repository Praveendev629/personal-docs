import React, { useState } from "react";
import { useListDropboxFiles, getListDropboxFilesQueryKey, DropboxFile, useGetFileLink } from "@workspace/api-client-react";
import { useDocstoreActions } from "@/hooks/use-docstore";
import { UploadFab } from "@/components/upload-fab";
import { ImageLightbox } from "@/components/image-lightbox";

import { ImageIcon, MoreVertical, Download, Trash2, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

function ImageThumbnail({ file, onClick, onDownload, onDelete }: { file: DropboxFile, onClick: () => void, onDownload: () => void, onDelete: () => void }) {
  // Since we don't have direct thumbnail URLs from this API, 
  // we could either use a generic icon or fetch the link immediately.
  // For better performance in a grid, we'll fetch links individually when they come into view,
  // or for simplicity here we just use the name and a placeholder until clicked.
  
  // Note: A real implementation might use an IntersectionObserver to call `useGetFileLink` 
  // only when visible to generate thumbnails. For this mockup, we'll use a clean placeholder.
  
  return (
    <div className="relative group aspect-square bg-muted rounded-xl overflow-hidden border">
      <div 
        className="w-full h-full flex flex-col items-center justify-center p-4 cursor-pointer hover:bg-muted/80 transition-colors"
        onClick={onClick}
      >
        <ImageIcon className="h-8 w-8 text-muted-foreground/50 mb-2" />
        <span className="text-xs text-center text-muted-foreground font-medium truncate w-full px-2">
          {file.name}
        </span>
      </div>
      
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size="icon" className="h-8 w-8 rounded-full shadow-sm bg-background/80 backdrop-blur-sm border-0">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onDownload}>
              <Download className="mr-2 h-4 w-4" />
              <span>Download</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDelete} className="text-destructive focus:bg-destructive/10">
              <Trash2 className="mr-2 h-4 w-4" />
              <span>Delete</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

export default function ImagesPage() {
  const { data, isLoading } = useListDropboxFiles(
    { type: "images" },
    { query: { queryKey: getListDropboxFilesQueryKey({ type: "images" }) } }
  );
  
  const { handleDownload, handleDelete } = useDocstoreActions();
  const getFileLink = useGetFileLink();
  
  const [activeImage, setActiveImage] = useState<{ file: DropboxFile, url: string } | null>(null);
  const [query, setQuery] = useState("");

  const filtered = (data?.files ?? []).filter(f =>
    f.name.toLowerCase().includes(query.toLowerCase())
  );

  const handleOpenLightbox = async (file: DropboxFile) => {
    try {
      const res = await getFileLink.mutateAsync({ data: { path: file.path_lower } });
      if (res && res.link) {
        setActiveImage({ file, url: res.link });
      }
    } catch (e) {
      console.error("Failed to load image preview");
    }
  };

  return (
    <div className="flex-1 w-full px-4 py-6 md:py-8 space-y-6">
      <header className="mb-4">
        <h1 className="text-3xl font-semibold tracking-tight">Images</h1>
        <p className="text-muted-foreground mt-1">Your photo library.</p>
      </header>

      <div className="relative max-w-3xl mx-auto">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          data-testid="input-search-images"
          type="search"
          placeholder="Search images..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          className="pl-9 pr-9 rounded-xl"
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            data-testid="button-clear-search-images"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Skeleton key={i} className="aspect-square rounded-xl" />
          ))}
        </div>
      ) : data?.files && data.files.length === 0 ? (
        <div className="text-center py-20 px-4 border border-dashed rounded-2xl bg-muted/20 max-w-3xl mx-auto">
          <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
            <ImageIcon className="h-8 w-8 text-muted-foreground/50" />
          </div>
          <h3 className="text-lg font-medium text-foreground mb-1">No images yet</h3>
          <p className="text-sm text-muted-foreground max-w-xs mx-auto mb-6">
            Upload your first photo using the + button below.
          </p>
        </div>
      ) : data?.files && data.files.length > 0 && filtered.length === 0 ? (
        <div className="text-center py-16 px-4 border border-dashed rounded-2xl bg-muted/20 max-w-3xl mx-auto">
          <div className="w-14 h-14 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
            <Search className="h-6 w-6 text-muted-foreground/50" />
          </div>
          <h3 className="text-base font-medium text-foreground mb-1">No results for "{query}"</h3>
          <p className="text-sm text-muted-foreground">Try a different search term.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-4">
          {filtered.map(file => (
            <ImageThumbnail 
              key={file.id} 
              file={file} 
              onClick={() => handleOpenLightbox(file)}
              onDownload={() => handleDownload(file)}
              onDelete={() => handleDelete(file)}
            />
          ))}
        </div>
      )}

      {activeImage && (
        <ImageLightbox
          src={activeImage.url}
          alt={activeImage.file.name}
          onClose={() => setActiveImage(null)}
          onDownload={() => handleDownload(activeImage.file)}
          onDelete={() => {
            handleDelete(activeImage.file);
            setActiveImage(null);
          }}
        />
      )}

      <UploadFab />
    </div>
  );
}
