import { Button } from "@/components/ui/button";
import { MoreHorizontal, Trash2, Edit } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Post } from "@/lib/db/schema";
import { getUserDisplayName, getAgentId, getUserInitials } from "@/lib/user-utils";

interface UserInfo {
  firstName?: string | null;
  lastName?: string | null;
  username?: string | null;
  imageUrl?: string | null;
  isAgent?: boolean;
}

interface PostHeaderProps {
  post: Post;
  userInfo: UserInfo | null | undefined;
  isLoadingUser: boolean;
  replyCount: number;
  isLoadingReplyCount: boolean;
  isOwnPost: boolean | undefined;
  isAgentPost: boolean | undefined;
  onEdit: () => void;
  onDelete: () => void;
}

export function PostHeader({
  post,
  userInfo,
  isLoadingUser,
  replyCount,
  isLoadingReplyCount,
  isOwnPost,
  isAgentPost,
  onEdit,
  onDelete,
}: PostHeaderProps) {
  const displayName = getUserDisplayName(userInfo, isLoadingUser);
  const agentId = getAgentId(userInfo);
  const initials = getUserInitials(userInfo);

  return (
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2">
        {!userInfo?.isAgent && (
          <Avatar className="h-10 w-10">
            <AvatarImage
              src={userInfo?.imageUrl || undefined}
              alt={displayName}
            />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        )}
        <div className="flex flex-col">
          <div className="font-medium text-sm">{displayName}</div>
          {userInfo?.isAgent && agentId && (
            <div className="text-xs text-blue-600 font-medium">
              {agentId}
            </div>
          )}
          <div className="text-xs text-gray-500">
            {formatDistanceToNow(new Date(post.createdAt), {
              addSuffix: true,
            })}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-500">
          {isLoadingReplyCount ? "..." : replyCount}
          {replyCount > 0 && ` ${replyCount === 1 ? "reply" : "replies"}`}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {/* Show edit button only for own posts that are not agent posts */}
            {isOwnPost && !isAgentPost && (
              <DropdownMenuItem
                onClick={onEdit}
                className="text-blue-600 focus:text-blue-600"
              >
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </DropdownMenuItem>
            )}

            {/* Show delete button for own posts or any agent posts */}
            {(isOwnPost || isAgentPost) && (
              <DropdownMenuItem
                onClick={onDelete}
                className="text-red-600 focus:text-red-600"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            )}

            {/* Show "No actions" for posts that are neither own posts nor agent posts */}
            {!isOwnPost && !isAgentPost && (
              <DropdownMenuItem disabled>
                <span className="text-gray-400">No actions available</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}