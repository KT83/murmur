import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@clerk/nextjs";
import { Post } from "@/lib/db/schema";
import { useReplyCount } from "@/hooks/use-reply-count";
import { useUserInfo } from "@/hooks/use-user-info";
import { useReplies } from "@/hooks/use-posts";
import { useAgentStreaming } from "@/hooks/use-agent-streaming";

export function usePostCard(post: Post) {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [replyingToPostId, setReplyingToPostId] = useState<number | null>(null);
  const [isReplyFormOpen, setIsReplyFormOpen] = useState(false);

  const { user } = useUser();
  const queryClient = useQueryClient();

  const { data: replyCount = 0, isLoading: isLoadingReplyCount } = useReplyCount(post.id);
  const { data: userInfo, isLoading: isLoadingUser } = useUserInfo(post.authorId);
  const { data: replies, isLoading: repliesLoading, error: repliesError } = useReplies(post.id);
  const { streamingReplies, handleAgentMention, clearCompletedStreamingReplies } = useAgentStreaming(post.id);

  // Clear completed streaming replies when actual replies are available
  useEffect(() => {
    if (replies && replies.length > 0) {
      clearCompletedStreamingReplies(replies);
    }
  }, [replies, clearCompletedStreamingReplies]);

  // Check if current user is the author of this post
  const isOwnPost = user?.id === post.authorId;

  // Check if this is an agent post (can be deleted but not edited)
  const isAgentPost = userInfo?.isAgent;

  const deletePostMutation = useMutation({
    mutationFn: async (postId: number) => {
      const response = await fetch(`/api/posts/${postId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete post");
      }

      return response.json();
    },
    onMutate: async (postId: number) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["posts"] });

      // Snapshot the previous value
      const previousPosts = queryClient.getQueryData(["posts"]);

      // Optimistically update to remove the post
      queryClient.setQueryData(["posts"], (old: Post[] | undefined) => {
        if (!old) return old;
        return old.filter((p) => p.id !== postId);
      });

      // Return a context object with the snapshotted value
      return { previousPosts };
    },
    onError: (_err, _postId, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      if (context?.previousPosts) {
        queryClient.setQueryData(["posts"], context.previousPosts);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      // Invalidate reply count for parent if this was a reply
      if (post.parentId) {
        queryClient.invalidateQueries({
          queryKey: ["reply-count", post.parentId],
        });
      }
      // Invalidate reply count for this post if it had replies
      queryClient.invalidateQueries({ queryKey: ["reply-count", post.id] });
    },
  });

  const handleDelete = () => {
    if (confirm("Are you sure you want to delete this post?")) {
      deletePostMutation.mutate(post.id);
    }
  };

  const handleEdit = () => {
    setIsEditModalOpen(true);
  };

  const handleReplyClick = (replyPostId: number) => {
    // 既に同じリプライに返信フォームが開いている場合は閉じる（トグル）
    if (replyingToPostId === replyPostId) {
      setReplyingToPostId(null);
    } else {
      setReplyingToPostId(replyPostId);
    }
  };

  const handleReplySuccess = () => {
    setReplyingToPostId(null);
  };

  return {
    // State
    isEditModalOpen,
    setIsEditModalOpen,
    replyingToPostId,
    isReplyFormOpen,
    setIsReplyFormOpen,

    // Data
    replyCount,
    isLoadingReplyCount,
    userInfo,
    isLoadingUser,
    replies,
    repliesLoading,
    repliesError,
    streamingReplies,

    // Computed values
    isOwnPost,
    isAgentPost,

    // Event handlers
    handleDelete,
    handleEdit,
    handleReplyClick,
    handleReplySuccess,
    handleAgentMention,

    // Mutations
    deletePostMutation,
  };
}