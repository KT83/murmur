"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { PostCard } from "./post-card";
import { PostDetailModal } from "./post-detail-modal";
import { Post } from "@/lib/db/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface TimelineProps {
  endpoint: string;
  queryKey: string[];
}

export function Timeline({ endpoint, queryKey }: TimelineProps) {
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const searchParams = useSearchParams();

  const {
    data: posts,
    isLoading,
    error,
  } = useQuery({
    queryKey,
    queryFn: async (): Promise<Post[]> => {
      const response = await fetch(endpoint);
      if (!response.ok) {
        throw new Error("Failed to fetch posts");
      }
      return response.json();
    },
  });

  // URLパラメータからモーダル状態を復元
  useEffect(() => {
    const postParam = searchParams.get("post");
    if (postParam) {
      const postId = parseInt(postParam);
      if (!isNaN(postId)) {
        setSelectedPostId(postId);
        setModalOpen(true);
      }
    } else {
      setModalOpen(false);
      setSelectedPostId(null);
    }
  }, [searchParams]);

  const handleReplyClick = (postId: number) => {
    setSelectedPostId(postId);
    setModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-0">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="border rounded-lg p-4">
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
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          Failed to load posts. Please try again later.
        </AlertDescription>
      </Alert>
    );
  }

  if (!posts || posts.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">No posts found.</div>
    );
  }

  return (
    <>
      <div className="space-y-0">
        {posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onReplyClick={handleReplyClick}
            useCompactReplies={true}
            showInlineReplies={true}
          />
        ))}
      </div>

      <PostDetailModal
        postId={selectedPostId}
        open={modalOpen}
        onOpenChange={setModalOpen}
      />
    </>
  );
}
