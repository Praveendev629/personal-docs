import React from "react";
import { X, Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ImageLightboxProps {
  src: string;
  alt: string;
  onClose: () => void;
  onDownload: () => void;
  onDelete: () => void;
}

export function ImageLightbox({ src, alt, onClose, onDownload, onDelete }: ImageLightboxProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <Button variant="secondary" size="icon" className="rounded-full" onClick={onDownload}>
          <Download className="h-4 w-4" />
        </Button>
        <Button variant="destructive" size="icon" className="rounded-full" onClick={onDelete}>
          <Trash2 className="h-4 w-4" />
        </Button>
        <Button variant="secondary" size="icon" className="rounded-full" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <img
        src={src}
        alt={alt}
        className="max-w-full max-h-full object-contain p-4 animate-in zoom-in-95 duration-200"
      />
    </div>
  );
}
