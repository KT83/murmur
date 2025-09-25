"use client";

import { SharedPostDetail } from "@/components/shared-post-detail";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Maximize2, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

interface PostDetailModalProps {
  postId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PostDetailModal({
  postId,
  open,
  onOpenChange,
}: PostDetailModalProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // URL管理: モーダルの開閉に応じてURLパラメータを更新
  useEffect(() => {
    if (open && postId) {
      const params = new URLSearchParams(searchParams);
      params.set("post", postId.toString());
      router.push(`?${params.toString()}`, { scroll: false });
    } else if (!open) {
      const params = new URLSearchParams(searchParams);
      params.delete("post");
      const newQuery = params.toString();
      router.push(newQuery ? `?${newQuery}` : window.location.pathname, {
        scroll: false,
      });
    }
  }, [open, postId, router, searchParams]);

  const handleFullScreen = () => {
    if (postId) {
      // Just navigate - no need to close modal as we're leaving the page
      router.push(`/post/${postId}`);
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    onOpenChange(newOpen);
    if (!newOpen) {
      const params = new URLSearchParams(searchParams);
      params.delete("post");
      const newQuery = params.toString();
      router.push(newQuery ? `?${newQuery}` : window.location.pathname, {
        scroll: false,
      });
    }
  };

  if (!open || !postId) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="sm:max-w-4xl md:max-w-6xl max-h-[80vh] overflow-hidden flex flex-col"
        showCloseButton={false}
      >
        <DialogHeader className="flex-shrink-0 flex flex-row items-center justify-between border-b pb-4">
          <DialogTitle>Post</DialogTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleFullScreen}
              className="gap-2"
            >
              <Maximize2 className="h-4 w-4" />
              全画面で開く
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleOpenChange(false)}
              className="h-8 w-8 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          {postId && <SharedPostDetail postId={postId} className="h-full" />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
