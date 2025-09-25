"use client";

import { Button } from "@/components/ui/button";
import { MoreHorizontal, Trash2, MessageCircle, Edit } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import Image from "next/image";
import { Post } from "@/lib/db/schema";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Response } from "@/components/ai-elements/response";
import { useUserInfo } from "@/hooks/use-user-info";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { PostEditModal } from "./post-edit-modal";
import { useState } from "react";
import { useUser } from "@clerk/nextjs";

interface ReplyCardProps {
  post: Post & {
    isAgentResponse?: boolean;
    agentName?: string;
    agentDisplayId?: string;
    replyingTo?: {
      id: number;
      content: string;
    };
  };
  onReplyClick?: (postId: number) => void;
  isStreaming?: boolean;
  streamingStartedAt?: Date;
}

export function ReplyCard({
  post,
  onReplyClick,
  isStreaming,
  streamingStartedAt,
}: ReplyCardProps) {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const { user } = useUser();
  const queryClient = useQueryClient();
  // For agent responses, use the data from the post itself instead of fetching separately
  const { data: userInfo, isLoading: isLoadingUser } = useUserInfo(
    post.isAgentResponse ? null : post.authorId
  );

  // Check if current user is the author of this post (excluding agent responses)
  const isOwnPost = user?.id === post.authorId && !post.isAgentResponse;

  // Check if this is an agent response (can be deleted but not edited)
  const isAgentResponse = post.isAgentResponse;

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
      // Cancel outgoing refetches for all relevant queries
      await queryClient.cancelQueries({ queryKey: ["posts"] });
      await queryClient.cancelQueries({ queryKey: ["replies"] });
      await queryClient.cancelQueries({ queryKey: ["post"] });

      // Snapshot the previous values
      const previousPosts = queryClient.getQueryData(["posts"]);
      const previousReplies = queryClient.getQueryData([
        "replies",
        post.parentId,
      ]);
      const previousPost = queryClient.getQueryData(["post", post.parentId]);

      // Optimistically remove the reply from all relevant query data
      queryClient.setQueryData(["posts"], (old: Post[] | undefined) => {
        if (!old) return old;
        return old.filter((p) => p.id !== postId);
      });

      if (post.parentId) {
        queryClient.setQueryData(
          ["replies", post.parentId],
          (old: Post[] | undefined) => {
            if (!old) return old;
            return old.filter((p) => p.id !== postId);
          }
        );
      }

      // Return context for rollback
      return { previousPosts, previousReplies, previousPost };
    },
    onError: (err, postId, context) => {
      // Rollback optimistic updates on error
      if (context?.previousPosts) {
        queryClient.setQueryData(["posts"], context.previousPosts);
      }
      if (context?.previousReplies && post.parentId) {
        queryClient.setQueryData(
          ["replies", post.parentId],
          context.previousReplies
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      queryClient.invalidateQueries({ queryKey: ["replies"] });
      queryClient.invalidateQueries({ queryKey: ["post"] });
      // Invalidate reply count for parent if this was a reply
      if (post.parentId) {
        queryClient.invalidateQueries({
          queryKey: ["reply-count", post.parentId],
        });
      }
    },
  });

  const handleDelete = () => {
    if (confirm("Are you sure you want to delete this reply?")) {
      deletePostMutation.mutate(post.id);
    }
  };

  const handleEdit = () => {
    setIsEditModalOpen(true);
  };

  const processContentForMarkdown = (content: string) => {
    return content
      .replace(/#(\w+)/g, "[$&](/hashtag/$1)")
      .replace(/@(\w+)/g, '<span class="text-blue-600 font-medium">$&</span>');
  };

  const stripHtmlTags = (content: string) => {
    // Remove HTML tags and decode entities
    return content
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/&nbsp;/g, ' ') // Replace non-breaking spaces
      .replace(/&amp;/g, '&') // Replace HTML entities
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();
  };

  const getUserDisplayName = () => {
    // For agent responses, use the agent data from the post
    if (post.isAgentResponse) {
      return post.agentName || "AI Agent";
    }

    if (isLoadingUser) return "Loading...";
    if (!userInfo) return "Unknown User";

    if (userInfo.isAgent) {
      return userInfo.firstName || userInfo.username || "AI Agent";
    }

    if (userInfo.firstName || userInfo.lastName) {
      return `${userInfo.firstName || ""} ${userInfo.lastName || ""}`.trim();
    }

    return userInfo.username || "Unknown User";
  };

  const getAgentId = () => {
    // For agent responses, use the agent data from the post
    if (post.isAgentResponse) {
      return post.agentDisplayId ? `@${post.agentDisplayId}` : null;
    }

    if (userInfo?.isAgent) {
      return `@${userInfo.username}`;
    }
    return null;
  };

  const getUserInitials = () => {
    // For agent responses, use the agent data from the post
    if (post.isAgentResponse) {
      return post.agentDisplayId?.charAt(0).toUpperCase() || "A";
    }

    if (!userInfo) return "?";

    if (userInfo.isAgent) {
      return userInfo.username?.charAt(0).toUpperCase() || "A";
    }

    const firstName = userInfo.firstName || "";
    const lastName = userInfo.lastName || "";

    if (firstName && lastName) {
      return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
    }

    if (firstName) {
      return firstName.charAt(0).toUpperCase();
    }

    if (userInfo.username) {
      return userInfo.username.charAt(0).toUpperCase();
    }

    return "?";
  };

  return (
    <div className="py-2 transition-colors rounded-r-lg">
      {/* User Information Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {!post.isAgentResponse && !userInfo?.isAgent && (
            <Avatar className="size-5">
              <AvatarImage
                src={userInfo?.imageUrl || undefined}
                alt={getUserDisplayName()}
              />
              <AvatarFallback className="text-xs">
                {getUserInitials()}
              </AvatarFallback>
            </Avatar>
          )}
          <div className="flex flex-row items-center gap-2">
            {post.isAgentResponse || userInfo?.isAgent ? (
              <div className="flex items-center gap-2">
                <div className="font-medium text-sm">
                  {getUserDisplayName()}
                </div>
                <div className="text-sm text-blue-600 font-medium">
                  {getAgentId()}
                </div>
              </div>
            ) : (
              <div className="font-medium text-sm">{getUserDisplayName()}</div>
            )}
            <div className="text-sm text-gray-500">
              {isStreaming
                ? `Started ${formatDistanceToNow(
                    streamingStartedAt || new Date(),
                    { addSuffix: true }
                  )}`
                : formatDistanceToNow(new Date(post.createdAt), {
                    addSuffix: true,
                  })}
            </div>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
              <MoreHorizontal className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {/* Show edit button only for own posts that are not agent responses */}
            {isOwnPost && !isAgentResponse && (
              <DropdownMenuItem
                onClick={handleEdit}
                className="text-blue-600 focus:text-blue-600"
              >
                <Edit className="h-3 w-3 mr-2" />
                Edit
              </DropdownMenuItem>
            )}

            {/* Show delete button for own posts or any agent responses */}
            {(isOwnPost || isAgentResponse) && (
              <DropdownMenuItem
                onClick={handleDelete}
                className="text-red-600 focus:text-red-600"
              >
                <Trash2 className="h-3 w-3 mr-2" />
                Delete
              </DropdownMenuItem>
            )}

            {/* Show "No actions" for posts that are neither own posts nor agent responses */}
            {!isOwnPost && !isAgentResponse && (
              <DropdownMenuItem disabled>
                <span className="text-gray-400">No actions available</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Show who this is replying to */}
      {post.replyingTo && (
        <div className="mb-1">
          <span className="text-xs text-gray-500">
            Replying to: {stripHtmlTags(post.replyingTo.content)}
          </span>
        </div>
      )}

      <div className="mb-2 text-sm">
        <Response>{processContentForMarkdown(post.content)}</Response>
        {isStreaming && (
          <span className="inline-block w-2 h-4 bg-blue-500 animate-pulse ml-1" />
        )}
      </div>

      {post.imageUrl && (
        <div className="mb-2 relative">
          <Image
            src={post.imageUrl}
            alt="Reply image"
            width={300}
            height={200}
            className="rounded-md w-full h-auto object-cover max-w-sm"
          />
        </div>
      )}

      {/* Reply button */}
      {onReplyClick && (
        <div className="flex items-center gap-4 text-gray-500 mt-2">
          <Button
            variant="link"
            size="sm"
            className="text-gray-500"
            onClick={() => onReplyClick(post.id)}
          >
            <MessageCircle className="h-3 w-3" />
            <span className="text-xs">Reply</span>
          </Button>
        </div>
      )}

      <PostEditModal
        post={post}
        open={isEditModalOpen}
        onOpenChange={setIsEditModalOpen}
      />
    </div>
  );
}
