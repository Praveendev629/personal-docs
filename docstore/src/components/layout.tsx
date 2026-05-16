import React from "react";
import { Link, useLocation } from "wouter";
import { FileText, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useGetDropboxToken } from "@workspace/api-client-react";
import { DropboxBanner } from "./dropbox-banner";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { error } = useGetDropboxToken({ query: { retry: false } });

  const errorMessage = error?.error;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background relative pb-20">
      <DropboxBanner error={errorMessage} />
      
      <main className="flex-1 w-full max-w-5xl mx-auto flex flex-col relative z-0">
        {children}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 h-16 bg-card border-t shadow-[0_-4px_6px_-1px_rgb(0,0,0,0.05)] z-40 pb-safe">
        <div className="max-w-5xl mx-auto h-full flex items-center justify-around px-4">
          <Link href="/" className={cn(
            "flex flex-col items-center justify-center w-full h-full space-y-1 text-muted-foreground hover:text-primary transition-colors",
            location === "/" && "text-primary font-medium"
          )}>
            <FileText className="w-5 h-5" />
            <span className="text-[10px]">Documents</span>
          </Link>
          <Link href="/images" className={cn(
            "flex flex-col items-center justify-center w-full h-full space-y-1 text-muted-foreground hover:text-primary transition-colors",
            location === "/images" && "text-primary font-medium"
          )}>
            <ImageIcon className="w-5 h-5" />
            <span className="text-[10px]">Images</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
