"use client";

import { usePost } from "@/hooks/use-posts";
import { PostCard } from "@/components/post-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";
import { useClipboard } from "@/hooks/use-clipboard";
import { convertThreadToMarkdown, ThreadData } from "@/lib/utils/markdown";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";

interface SharedPostDetailProps {
  postId: number;
  className?: string;
}

export function SharedPostDetail({
  postId,
  className = "",
}: SharedPostDetailProps) {
  const {
    data: post,
    isLoading: postLoading,
    error: postError,
  } = usePost(postId);

  const { copied, copy } = useClipboard();

  // Fetch full thread data for markdown export
  const {
    data: threadData,
    isLoading: threadLoading,
  } = useQuery({
    queryKey: ['thread', postId],
    queryFn: async (): Promise<ThreadData> => {
      const response = await fetch(`/api/posts/${postId}/thread`);
      if (!response.ok) {
        throw new Error('Failed to fetch thread');
      }
      return response.json();
    },
    enabled: !!postId,
  });

  const handleCopyMarkdown = async () => {
    if (!threadData) {
      toast.error('スレッドデータが読み込まれていません');
      return;
    }

    const markdown = convertThreadToMarkdown(threadData);
    const success = await copy(markdown);

    if (success) {
      toast.success('スレッドをマークダウン形式でコピーしました');
    } else {
      toast.error('コピーに失敗しました');
    }
  };

  if (postLoading) {
    return (
      <div className={className}>
        <div className="border rounded-lg p-4">
          <div className="flex justify-between items-start mb-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-4" />
          </div>
          <Skeleton className="h-4 w-full mb-2" />
          <Skeleton className="h-4 w-3/4 mb-2" />
          <div className="flex items-center gap-4">
            <Skeleton className="h-4 w-12" />
          </div>
        </div>
      </div>
    );
  }

  if (postError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          Failed to load post. Please try again later.
        </AlertDescription>
      </Alert>
    );
  }

  if (!post) {
    return (
      <div className="text-center py-8 text-gray-500">Post not found.</div>
    );
  }

  return (
    <div className={className}>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">スレッド</h2>
        <Button
          variant="outline"
          size="sm"
          onClick={handleCopyMarkdown}
          disabled={!threadData || threadLoading}
          className="flex items-center gap-2"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4" />
              コピー済み
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              マークダウンでコピー
            </>
          )}
        </Button>
      </div>
      <PostCard
        post={post}
        showInlineReplies={true}
        useCompactReplies={false}
      />
    </div>
  );
}