"use client";

import { useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

interface StreamingReply {
  agentName: string;
  agentId: string;
  content: string;
  isComplete: boolean;
  error?: string;
  startedAt: Date;
}

export function useAgentStreaming(postId?: number) {
  const queryClient = useQueryClient();
  const [streamingReplies, setStreamingReplies] = useState<Map<string, StreamingReply>>(new Map());

  const handleAgentMention = useCallback(async (agentId: string, mentionPostId: number) => {
    console.log('[useAgentStreaming] handleAgentMention called:', { agentId, mentionPostId });

    // Add to streaming replies state
    setStreamingReplies(prev => {
      const newMap = new Map(prev);
      const streamingReply = {
        agentName: agentId, // Will be updated when streaming starts
        agentId,
        content: '',
        isComplete: false,
        startedAt: new Date(),
      };
      newMap.set(agentId, streamingReply);

      console.log('[useAgentStreaming] Added streaming reply:', { agentId, streamingReply });
      console.log('[useAgentStreaming] Current streaming replies:', Array.from(newMap.entries()));

      return newMap;
    });

    // Start streaming
    try {
      console.log('[useAgentStreaming] Starting agent stream for:', agentId);

      const response = await fetch('/api/agents/stream-response', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          postId: mentionPostId,
          agentId,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to start streaming');
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('No reader available');
      }

      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));

              console.log('[useAgentStreaming] Received stream data:', data);

              setStreamingReplies(prev => {
                const newMap = new Map(prev);
                const existing = newMap.get(agentId) || {
                  agentName: agentId,
                  agentId,
                  content: '',
                  isComplete: false,
                  startedAt: new Date(),
                };

                switch (data.type) {
                  case 'start':
                    newMap.set(agentId, {
                      ...existing,
                      agentName: data.agentName || agentId,
                    });
                    break;

                  case 'content':
                    newMap.set(agentId, {
                      ...existing,
                      content: data.fullContent || data.content || '',
                    });
                    break;

                  case 'complete':
                    newMap.set(agentId, {
                      ...existing,
                      isComplete: true,
                    });
                    console.log('[useAgentStreaming] Streaming completed for:', agentId);
                    break;

                  case 'error':
                    newMap.set(agentId, {
                      ...existing,
                      error: data.error,
                      isComplete: true,
                    });
                    break;
                }

                return newMap;
              });

              if (data.type === 'complete') {
                // Invalidate queries when streaming completes
                setTimeout(() => {
                  if (postId) {
                    queryClient.invalidateQueries({ queryKey: ['replies', postId] });
                  }
                  queryClient.invalidateQueries({ queryKey: ['posts'] });
                }, 100);
              }
            } catch (error) {
              console.error('Error parsing stream data:', error);
            }
          }
        }
      }
    } catch (error) {
      console.error('Failed to start agent stream:', error);
      // Update streaming state to show error
      setStreamingReplies(prev => {
        const newMap = new Map(prev);
        const existing = newMap.get(agentId);
        if (existing) {
          const errorReply = {
            ...existing,
            error: 'Failed to start response',
            isComplete: true,
          };
          newMap.set(agentId, errorReply);
          console.log('[useAgentStreaming] Set error state for streaming reply:', { agentId, errorReply });
        }
        return newMap;
      });
    }
  }, [postId, queryClient]);

  const clearCompletedStreamingReplies = useCallback((replies: Array<{ id: number; isAgentResponse?: boolean; agentDisplayId?: string }>) => {
    if (replies && replies.length > 0) {
      setStreamingReplies(prev => {
        const newMap = new Map(prev);
        const toRemove: string[] = [];

        // Check each streaming reply to see if it has a corresponding actual reply
        for (const [agentId, streamingReply] of prev) {
          if (streamingReply.isComplete) {
            // Look for a matching reply in the actual replies
            const hasActualReply = replies.some(reply =>
              reply.isAgentResponse && reply.agentDisplayId === agentId
            );

            if (hasActualReply) {
              toRemove.push(agentId);
            }
          }
        }

        // Only update if there are items to remove
        if (toRemove.length > 0) {
          toRemove.forEach(agentId => {
            newMap.delete(agentId);
          });
          return newMap;
        }

        // Return the same map if no changes needed
        return prev;
      });
    }
  }, []); // Remove streamingReplies dependency to prevent infinite loops

  return {
    streamingReplies,
    handleAgentMention,
    clearCompletedStreamingReplies,
  };
}