"use client";

import { SharedPostDetail } from "@/components/shared-post-detail";

interface PostDetailClientProps {
  postId: number;
}

export function PostDetailClient({ postId }: PostDetailClientProps) {
  return <SharedPostDetail postId={postId} />;
}
