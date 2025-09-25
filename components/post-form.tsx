"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  TiptapPostEditor,
  type TiptapPostEditorRef,
} from "@/components/tiptap-post-editor";
import { ArrowUp } from "lucide-react";

interface PostFormProps {
  parentId?: number;
  placeholder?: string;
  onSuccess?: () => void;
  initialContent?: string;
  onAgentMention?: (agentId: string, postId: number) => void;
}

export function PostForm({
  parentId,
  placeholder = "What's happening?",
  onSuccess,
  initialContent = "",
  onAgentMention,
}: PostFormProps) {
  const [content, setContent] = useState(initialContent);
  const [isEditorFocused, setIsEditorFocused] = useState(false);
  const editorRef = useRef<TiptapPostEditorRef>(null);
  const queryClient = useQueryClient();

  // Memoize setContent to prevent TiptapPostEditor re-renders
  const handleContentChange = useCallback((newContent: string) => {
    setContent(newContent);
  }, []);

  // Handle editor focus/blur events
  const handleEditorFocus = useCallback(() => {
    setIsEditorFocused(true);
  }, []);

  const handleEditorBlur = useCallback(() => {
    setIsEditorFocused(false);
  }, []);

  // Update content when initialContent changes
  useEffect(() => {
    if (initialContent) {
      setContent(initialContent);
      // Focus editor
      setTimeout(() => {
        editorRef.current?.focus();
      }, 100);
    }
  }, [initialContent]);

  // Function to extract agent mentions from Tiptap HTML content
  const extractAgentMentions = useCallback((content: string): string[] => {
    // Extract from Tiptap mention nodes
    const mentionRegex =
      /<span[^>]*data-type="mention"[^>]*data-id="([^"]*)"[^>]*>@([^<]*)<\/span>/g;

    const mentionMatches = [...content.matchAll(mentionRegex)];
    const agentIds = mentionMatches.map((match) => match[2]);

    return [...new Set(agentIds)]; // Remove duplicates
  }, []);

  const createPostMutation = useMutation({
    mutationFn: async (data: { content: string; parentId?: number }) => {
      const endpoint = parentId
        ? `/api/posts/${parentId}/replies`
        : "/api/posts";

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error("Failed to create post");
      }

      return response.json();
    },
    onSuccess: async (responseData, variables) => {
      setContent("");
      editorRef.current?.setContent("");
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      if (parentId) {
        queryClient.invalidateQueries({ queryKey: ["post", parentId] });
        queryClient.invalidateQueries({ queryKey: ["replies", parentId] });
      }

      // Extract agent mentions and trigger streaming
      const agentMentions = extractAgentMentions(variables.content);
      agentMentions.forEach((agentId) => {
        onAgentMention?.(agentId, responseData.id);
      });

      // Check if this is a reply to an agent's question and auto-trigger the agent
      if (parentId && agentMentions.length === 0) {
        try {
          const response = await fetch(`/api/posts/${parentId}/check-agent-question`);
          if (response.ok) {
            const questionResult = await response.json();
            if (questionResult.isQuestion && questionResult.agentDisplayId) {
              // Automatically trigger the agent that asked the question
              onAgentMention?.(questionResult.agentDisplayId, responseData.id);
            }
          }
        } catch (error) {
          console.error("Error checking if parent is agent question:", error);
        }
      }

      onSuccess?.();
    },
  });

  const handleSubmit = useCallback(
    (e?: React.FormEvent) => {
      e?.preventDefault();
      // Get the latest content directly from the editor to ensure we have the most up-to-date content
      const editorContent = editorRef.current?.getCurrentContent() || "";
      const textLength = editorRef.current?.getTextLength() || 0;

      console.log("handleSubmit called:", {
        editorContent,
        textLength,
        content,
      }); // Debug log

      if (textLength > 0 && editorContent.trim()) {
        createPostMutation.mutate({ content: editorContent.trim(), parentId });
      }
    },
    [content, createPostMutation, parentId]
  );

  const textLength = editorRef.current?.getTextLength() || 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="relative">
        <TiptapPostEditor
          ref={editorRef}
          content={content}
          onChange={handleContentChange}
          placeholder={placeholder}
          className="min-h-[36px] border-b"
          onSubmit={handleSubmit}
          onFocus={handleEditorFocus}
          onBlur={handleEditorBlur}
        />
        {isEditorFocused && (
          <div className="flex items-center justify-between px-1 absolute bottom-1 right-1 gap-3 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            <span className="text-xs opacity-45">Press Cmd+Enter to submit</span>
            <Button
              type="submit"
              disabled={textLength === 0 || createPostMutation.isPending}
              className="rounded-full size-7"
              size="icon"
            >
              <ArrowUp />
            </Button>
          </div>
        )}
      </div>
    </form>
  );
}
