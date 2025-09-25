"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Post } from "@/lib/db/schema";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { TiptapPostEditor } from "./tiptap-post-editor";

interface PostEditModalProps {
  post: Post;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PostEditModal({ post, open, onOpenChange }: PostEditModalProps) {
  const [content, setContent] = useState(post.content);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const queryClient = useQueryClient();

  const updatePostMutation = useMutation({
    mutationFn: async ({ postId, content }: { postId: number; content: string }) => {
      const response = await fetch(`/api/posts/${postId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content }),
      });

      if (!response.ok) {
        throw new Error("Failed to update post");
      }

      return response.json();
    },
    onMutate: async ({ postId, content }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["posts"] });
      await queryClient.cancelQueries({ queryKey: ["post", postId] });

      // Snapshot the previous values
      const previousPosts = queryClient.getQueryData(["posts"]);
      const previousPost = queryClient.getQueryData(["post", postId]);

      // Optimistically update the post content
      queryClient.setQueryData(["posts"], (old: Post[] | undefined) => {
        if (!old) return old;
        return old.map((p) =>
          p.id === postId
            ? { ...p, content, updatedAt: new Date() }
            : p
        );
      });

      queryClient.setQueryData(["post", postId], (old: unknown) => {
        if (!old) return old;
        return { ...old, content, updatedAt: new Date() };
      });

      return { previousPosts, previousPost };
    },
    onError: (err, variables, context) => {
      // Rollback optimistic updates on error
      if (context?.previousPosts) {
        queryClient.setQueryData(["posts"], context.previousPosts);
      }
      if (context?.previousPost) {
        queryClient.setQueryData(["post", variables.postId], context.previousPost);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      queryClient.invalidateQueries({ queryKey: ["post", post.id] });
      onOpenChange(false);
    },
  });

  const handleSubmit = async () => {
    if (!content.trim()) return;

    setIsSubmitting(true);
    try {
      await updatePostMutation.mutateAsync({ postId: post.id, content });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    setContent(post.content); // Reset to original content
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Post</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="min-h-[200px]">
            <TiptapPostEditor
              content={content}
              onChange={setContent}
              placeholder="What's on your mind?"
            />
          </div>

          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={handleCancel}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting || !content.trim()}
            >
              {isSubmitting ? "Updating..." : "Update Post"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}