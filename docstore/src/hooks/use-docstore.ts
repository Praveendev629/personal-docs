import { useQueryClient } from "@tanstack/react-query";
import { 
  useDeleteFile, 
  useGetFileLink, 
  getListDropboxFilesQueryKey,
  DropboxFile
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

export function useDocstoreActions() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const deleteFile = useDeleteFile();
  const getFileLink = useGetFileLink();

  const handleDelete = async (file: DropboxFile) => {
    try {
      await deleteFile.mutateAsync({ data: { path: file.path_lower } });
      
      // Invalidate both lists to be safe
      queryClient.invalidateQueries({ queryKey: getListDropboxFilesQueryKey({ type: "documents" }) });
      queryClient.invalidateQueries({ queryKey: getListDropboxFilesQueryKey({ type: "images" }) });
      
      toast({
        title: "File deleted",
        description: `${file.name} has been removed.`,
      });
    } catch (error: any) {
      toast({
        title: "Delete failed",
        description: error?.message || "An unexpected error occurred.",
        variant: "destructive",
      });
    }
  };

  const handleDownload = async (file: DropboxFile) => {
    try {
      const res = await getFileLink.mutateAsync({ data: { path: file.path_lower } });
      if (res && res.link) {
        window.open(res.link, "_blank");
      }
    } catch (error: any) {
      toast({
        title: "Download failed",
        description: error?.message || "Could not retrieve download link.",
        variant: "destructive",
      });
    }
  };

  return {
    handleDelete,
    handleDownload,
    isDeleting: deleteFile.isPending,
    isDownloading: getFileLink.isPending,
  };
}
