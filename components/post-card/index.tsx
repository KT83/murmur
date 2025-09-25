"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Post } from "@/lib/db/schema";
import { PostEditModal } from "../post-edit-modal";
import { PostHeader } from "./post-header";
import { PostContent } from "./post-content";
import { PostActions } from "./post-actions";
import { PostReplies } from "./post-replies";
import { usePostCard } from "@/hooks/use-post-card";

interface PostCardProps {
  post: Post;
  showReplyButton?: boolean;
  showInlineReplies?: boolean;
  onReplyClick?: (postId: number) => void;
  useCompactReplies?: boolean;
  showPersistentReplyForm?: boolean;
}

export function PostCard({
  post,
  showReplyButton = true,
  showInlineReplies = true,
  onReplyClick,
  useCompactReplies = false,
  showPersistentReplyForm = true,
}: PostCardProps) {
  const {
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
  } = usePostCard(post);

  return (
    <Card className="transition-colors rounded-sm shadow-none border-none gap-3">
      <CardContent className="">
        <PostHeader
          post={post}
          userInfo={userInfo}
          isLoadingUser={isLoadingUser}
          replyCount={replyCount}
          isLoadingReplyCount={isLoadingReplyCount}
          isOwnPost={isOwnPost}
          isAgentPost={isAgentPost}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />

        <PostContent post={post} />

        <PostActions
          post={post}
          showReplyButton={showReplyButton}
          showInlineReplies={showInlineReplies}
          replyCount={replyCount}
          isLoadingReplyCount={isLoadingReplyCount}
          isOwnPost={isOwnPost}
          isAgentPost={isAgentPost}
          onReplyClick={onReplyClick}
          onToggleReplyForm={() => setIsReplyFormOpen(!isReplyFormOpen)}
          onEdit={handleEdit}
        />
      </CardContent>

      {/* Inline Replies Section */}
      {showInlineReplies && (
        <PostReplies
          post={post}
          useCompactReplies={useCompactReplies}
          isReplyFormOpen={isReplyFormOpen}
          replyingToPostId={replyingToPostId}
          replies={replies}
          repliesLoading={repliesLoading}
          repliesError={repliesError}
          streamingReplies={streamingReplies}
          showPersistentReplyForm={showPersistentReplyForm}
          onAgentMention={handleAgentMention}
          onReplyClick={handleReplyClick}
          onReplySuccess={handleReplySuccess}
        />
      )}

      <PostEditModal
        post={post}
        open={isEditModalOpen}
        onOpenChange={setIsEditModalOpen}
      />
    </Card>
  );
}
