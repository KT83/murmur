"use client";

import { formatDistanceToNow } from "date-fns";
import { Post } from "@/lib/db/schema";
import { useUserInfo } from "@/hooks/use-user-info";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface ReplySummaryProps {
  post: Post & {
    isAgentResponse?: boolean;
    agentName?: string;
    agentDisplayId?: string;
  };
  isStreaming?: boolean;
  streamingStartedAt?: Date;
}

export function ReplySummary({
  post,
  isStreaming,
  streamingStartedAt,
}: ReplySummaryProps) {
  const { data: userInfo, isLoading: isLoadingUser } = useUserInfo(
    post.isAgentResponse ? null : post.authorId
  );

  const getUserDisplayName = () => {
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
    if (post.isAgentResponse) {
      return post.agentDisplayId ? `@${post.agentDisplayId}` : null;
    }

    if (userInfo?.isAgent) {
      return `@${userInfo.username}`;
    }
    return null;
  };

  const getUserInitials = () => {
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

  const truncateContent = (content: string, maxLength: number = 80) => {
    // Remove HTML tags and clean up content
    const cleanContent = content
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();

    if (cleanContent.length <= maxLength) {
      return cleanContent;
    }

    return cleanContent.substring(0, maxLength).trim() + "...";
  };

  return (
    <div className="flex items-start gap-2 py-2 px-3">
      {/* Small Avatar */}
      {!post.isAgentResponse && !userInfo?.isAgent && (
        <Avatar className="size-4 mt-0.5">
          <AvatarImage
            src={userInfo?.imageUrl || undefined}
            alt={getUserDisplayName()}
          />
          <AvatarFallback className="text-xs text-gray-600">
            {getUserInitials()}
          </AvatarFallback>
        </Avatar>
      )}

      <div className="flex-1 min-w-0">
        {/* Header with name and time */}
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-medium text-gray-900 truncate">
            {getUserDisplayName()}
          </span>
          {(post.isAgentResponse || userInfo?.isAgent) && getAgentId() && (
            <span className="text-xs text-blue-600 font-medium">
              {getAgentId()}
            </span>
          )}
          <span className="text-xs text-gray-500 flex-shrink-0">
            {isStreaming
              ? formatDistanceToNow(streamingStartedAt || new Date(), {
                  addSuffix: true,
                })
              : formatDistanceToNow(new Date(post.createdAt), {
                  addSuffix: true,
                })}
          </span>
        </div>

        {/* Truncated content */}
        <div className="text-sm text-gray-700 leading-relaxed">
          {truncateContent(post.content)}
          {isStreaming && (
            <span className="inline-block w-1 h-3 bg-blue-500 animate-pulse ml-1" />
          )}
        </div>
      </div>
    </div>
  );
}
