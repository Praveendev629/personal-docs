import React from "react";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function DropboxBanner({ error }: { error?: string }) {
  if (!error) return null;

  // We can loosely detect a lack of credentials error
  if (error.includes("credentials") || error.includes("token")) {
    return (
      <Alert variant="destructive" className="mx-4 mt-4 mb-2">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Dropbox Disconnected</AlertTitle>
        <AlertDescription className="text-sm">
          Your Dropbox credentials appear to be missing or invalid. Please configure your Dropbox app and token to continue using DocStore.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert variant="destructive" className="mx-4 mt-4 mb-2">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>Connection Error</AlertTitle>
      <AlertDescription className="text-sm">{error}</AlertDescription>
    </Alert>
  );
}
