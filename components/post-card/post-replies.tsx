import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Post } from "@/lib/db/schema";
import { PostForm } from "../post-form";
import { ReplyCard } from "../reply-card";
import { ReplySummary } from "../reply-summary";
import { MAX_COMPACT_REPLIES } from "@/constants/post";
import { getReplyIndentClass } from "@/lib/utils";

interface StreamingReply {
  agentId: string;
  agentName: string;
  content: string;
  isComplete: boolean;
  startedAt: Date;
}

interface ReplyPost extends Post {
  isAgentResponse?: boolean;
  agentDisplayId?: string;
}

interface PostRepliesProps {
  post: Post;
  useCompactReplies: boolean;
  isReplyFormOpen: boolean;
  replyingToPostId: number | null;
  replies: ReplyPost[] | undefined;
  repliesLoading: boolean;
  repliesError: Error | null;
  streamingReplies: Map<string, StreamingReply>;
  showPersistentReplyForm?: boolean;
  onAgentMention: (agentId: string, mentionPostId: number) => Promise<void>;
  onReplyClick: (postId: number) => void;
  onReplySuccess: () => void;
}

export function PostReplies({
  post,
  useCompactReplies,
  isReplyFormOpen,
  replyingToPostId,
  replies,
  repliesLoading,
  repliesError,
  streamingReplies,
  showPersistentReplyForm = false,
  onAgentMention,
  onReplyClick,
  onReplySuccess,
}: PostRepliesProps) {
  return (
    <div className="px-4">
      <div className="border-t border-dotted pt-4">
        {/* Reply Form */}
        {showPersistentReplyForm ? (
          <div className="mb-4">
            <PostForm
              parentId={post.id}
              placeholder={`Reply to this post...`}
              onAgentMention={onAgentMention}
            />
          </div>
        ) : (
          <Collapsible open={isReplyFormOpen}>
            <CollapsibleContent>
              <div className="mb-4">
                <PostForm
                  parentId={post.id}
                  placeholder={`Reply to this post...`}
                  onAgentMention={onAgentMention}
                />
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Replies List */}
        <div className="space-y-0">
          {repliesLoading ? (
            <div className="text-sm text-gray-500">Loading replies...</div>
          ) : repliesError ? (
            <div className="text-sm text-red-500">Failed to load replies</div>
          ) : (
            <>
              {/* Show regular replies */}
              {replies &&
                replies.length > 0 &&
                (useCompactReplies
                  ? // Compact display for home screen
                    replies
                      .slice(0, MAX_COMPACT_REPLIES)
                      .map((reply, index) => {
                        const indentClass = getReplyIndentClass((reply.depth || 0) + 1);
                        return (
                          <div key={reply.id} className={indentClass}>
                            <ReplySummary post={reply} />
                            {index !==
                              Math.min(replies.length, MAX_COMPACT_REPLIES) -
                                1 && <div className="h-2" />}
                          </div>
                        );
                      })
                  : // Full display for detail pages
                    replies.map((reply, index) => {
                      const indentClass = getReplyIndentClass((reply.depth || 0) + 1);
                      return (
                        <div key={reply.id} className={`border-gray-100 ${indentClass}`}>
                          <ReplyCard post={reply} onReplyClick={onReplyClick} />
                          {replyingToPostId === reply.id && (
                            <div className="mt-2 ml-4">
                              <PostForm
                                parentId={reply.id}
                                placeholder={`Reply to this message...`}
                                onSuccess={onReplySuccess}
                                onAgentMention={onAgentMention}
                              />
                            </div>
                          )}
                          {index !== replies.length - 1 && (
                            <hr className="mt-3 border-border border-dotted" />
                          )}
                        </div>
                      );
                    }))}

              {/* Show streaming replies */}
              {(() => {
                const streamingRepliesArray = Array.from(
                  streamingReplies.values()
                );
                return streamingRepliesArray
                  .filter((streamingReply) => {
                    // Don't show completed streaming replies if there's already an actual reply
                    if (streamingReply.isComplete && replies) {
                      const hasActualReply = replies.some(
                        (reply) =>
                          reply.isAgentResponse &&
                          reply.agentDisplayId === streamingReply.agentId
                      );
                      return !hasActualReply;
                    }
                    return true;
                  })
                  .map((streamingReply) => {
                    // Convert streaming reply to Post format
                    const streamingPost = {
                      id: -Date.now(), // Temporary negative ID for streaming replies
                      content: streamingReply.content || "",
                      authorId: streamingReply.agentId,
                      imageUrl: null,
                      parentId: post.id,
                      createdAt: streamingReply.startedAt,
                      updatedAt: streamingReply.startedAt,
                      isAgentResponse: true,
                      agentName: streamingReply.agentName,
                      agentDisplayId: streamingReply.agentId,
                    };

                    const streamingIndentClass = getReplyIndentClass(1);
                    return useCompactReplies ? (
                      <div
                        key={`streaming-${streamingReply.agentId}`}
                        className={streamingIndentClass}
                      >
                        <ReplySummary
                          post={streamingPost}
                          isStreaming={!streamingReply.isComplete}
                          streamingStartedAt={streamingReply.startedAt}
                        />
                      </div>
                    ) : (
                      <div
                        key={`streaming-${streamingReply.agentId}`}
                        className={streamingIndentClass}
                      >
                        <ReplyCard
                          post={streamingPost}
                          isStreaming={!streamingReply.isComplete}
                          streamingStartedAt={streamingReply.startedAt}
                          onReplyClick={onReplyClick}
                        />
                      </div>
                    );
                  });
              })()}

              {/* Show "View more replies" link in compact mode when there are more replies */}
              {useCompactReplies &&
                replies &&
                replies.length > MAX_COMPACT_REPLIES && (
                  <div className="pl-4 mt-3">
                    <Link href={`/post/${post.id}`}>
                      <Button
                        variant="link"
                        size="sm"
                        className="text-blue-600 hover:text-blue-700 p-0 h-auto text-sm"
                      >
                        View {replies.length - MAX_COMPACT_REPLIES} more{" "}
                        {replies.length - MAX_COMPACT_REPLIES === 1
                          ? "reply"
                          : "replies"}
                      </Button>
                    </Link>
                  </div>
                )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
