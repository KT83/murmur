import { Button } from "@/components/ui/button";
import { MessageCircle, Edit, ArrowRight } from "lucide-react";
import Link from "next/link";
import { Post } from "@/lib/db/schema";

interface PostActionsProps {
  post: Post;
  showReplyButton: boolean;
  showInlineReplies: boolean;
  replyCount: number;
  isLoadingReplyCount: boolean;
  isOwnPost: boolean | undefined;
  isAgentPost: boolean | undefined;
  onReplyClick?: (postId: number) => void;
  onToggleReplyForm: () => void;
  onEdit: () => void;
}

export function PostActions({
  post,
  showReplyButton,
  showInlineReplies,
  replyCount,
  isLoadingReplyCount,
  isOwnPost,
  isAgentPost,
  onReplyClick,
  onToggleReplyForm,
  onEdit,
}: PostActionsProps) {
  return (
    <div className="flex items-center gap-4 text-gray-500">
      {showReplyButton && showInlineReplies && (
        <Button
          variant="link"
          size="sm"
          className="text-gray-500"
          onClick={onToggleReplyForm}
        >
          <MessageCircle className="h-4 w-4" />
          <span className="text-sm">Reply</span>
        </Button>
      )}
      {showReplyButton &&
        !showInlineReplies &&
        (onReplyClick ? (
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 p-0 h-auto text-gray-500 hover:text-blue-500"
            onClick={() => onReplyClick(post.id)}
          >
            <MessageCircle className="h-4 w-4" />
            <span className="text-sm">
              {isLoadingReplyCount ? "..." : replyCount}
            </span>
          </Button>
        ) : (
          <Link href={`/post/${post.id}`}>
            <Button
              variant="ghost"
              size="sm"
              className="gap-2 p-0 h-auto text-gray-500 hover:text-blue-500"
            >
              <MessageCircle className="h-4 w-4" />
              <span className="text-sm">
                {isLoadingReplyCount ? "..." : replyCount}
              </span>
            </Button>
          </Link>
        ))}

      {/* Edit */}
      {isOwnPost && !isAgentPost && (
        <Button
          variant="link"
          size="sm"
          className="text-gray-500"
          onClick={onEdit}
        >
          <Edit className="h-4 w-4" />
          <span className="text-sm">Edit</span>
        </Button>
      )}

      {/* Details */}
      <Link href={`/post/${post.id}`}>
        <Button variant="link" size="sm" className="text-gray-500">
          <ArrowRight className="h-4 w-4" />
          <span className="text-sm">Details</span>
        </Button>
      </Link>
    </div>
  );
}