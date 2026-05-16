import React, { useState, useRef } from "react";
import { useLocation } from "wouter";
import { Plus, UploadCloud, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useUploadFile, getListDropboxFilesQueryKey } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export function UploadFab() {
  const [location] = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [customName, setCustomName] = useState("");
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const uploadMutation = useUploadFile();

  const isImagesTab = location === "/images";
  const acceptType = isImagesTab ? "image/*" : undefined;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setCustomName(selectedFile.name);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64String = (e.target?.result as string).split(',')[1];
        if (!base64String) {
          throw new Error("Failed to read file.");
        }

        const path = `/${customName || file.name}`;
        
        await uploadMutation.mutateAsync({
          data: {
            path,
            content_base64: base64String,
            custom_name: customName || file.name
          }
        });

        toast({
          title: "Upload successful",
          description: `${customName || file.name} has been uploaded.`,
        });

        // Refresh lists
        queryClient.invalidateQueries({ queryKey: getListDropboxFilesQueryKey({ type: "documents" }) });
        queryClient.invalidateQueries({ queryKey: getListDropboxFilesQueryKey({ type: "images" }) });
        
        setIsOpen(false);
        resetForm();
      };
      
      reader.onerror = () => {
        throw new Error("Error reading file.");
      };

      reader.readAsDataURL(file);
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error?.message || "An unexpected error occurred.",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFile(null);
    setCustomName("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      resetForm();
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button 
          className="fixed bottom-24 right-6 h-14 w-14 rounded-full shadow-lg hover:shadow-xl transition-all p-0 z-50"
          size="icon"
        >
          <Plus className="h-6 w-6" />
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="rounded-t-2xl px-6 pb-safe">
        <SheetHeader className="mb-6 text-left">
          <SheetTitle className="text-xl">Upload File</SheetTitle>
          <SheetDescription>
            {isImagesTab ? "Upload an image to your Dropbox." : "Upload a document to your Dropbox."}
          </SheetDescription>
        </SheetHeader>
        
        <div className="space-y-6">
          <div className="space-y-2">
            <Label>Select File</Label>
            <div className="flex gap-2 items-center">
              <Button 
                variant="outline" 
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-24 border-dashed bg-muted/50 hover:bg-muted"
                type="button"
              >
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <UploadCloud className="h-6 w-6" />
                  <span>{file ? "Change File" : "Tap to browse"}</span>
                </div>
              </Button>
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                onChange={handleFileChange}
                accept={acceptType}
              />
            </div>
          </div>

          {file && (
            <div className="space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <Label htmlFor="filename">File name</Label>
              <Input 
                id="filename" 
                value={customName} 
                onChange={(e) => setCustomName(e.target.value)} 
                placeholder="Name your file..."
              />
            </div>
          )}

          <Button 
            className="w-full h-12 text-base" 
            disabled={!file || uploadMutation.isPending}
            onClick={handleUpload}
          >
            {uploadMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Uploading...
              </>
            ) : (
              "Upload to Dropbox"
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
