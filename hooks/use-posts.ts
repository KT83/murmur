'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Post } from '@/lib/db/schema';

export function usePosts() {
  return useQuery({
    queryKey: ['posts'],
    queryFn: async (): Promise<Post[]> => {
      const response = await fetch('/api/posts');
      if (!response.ok) {
        throw new Error('Failed to fetch posts');
      }
      return response.json();
    },
  });
}

export function usePost(id: number) {
  return useQuery({
    queryKey: ['post', id],
    queryFn: async () => {
      const response = await fetch(`/api/posts/${id}`);
      if (!response.ok) {
        throw new Error('Failed to fetch post');
      }
      return response.json();
    },
    enabled: !!id,
  });
}

export function useReplies(postId: number) {
  return useQuery({
    queryKey: ['replies', postId],
    queryFn: async (): Promise<(Post & {
      isAgentResponse?: boolean;
      agentName?: string;
      agentDisplayId?: string;
      replyingTo?: {
        id: number;
        content: string;
      };
    })[]> => {
      const response = await fetch(`/api/posts/${postId}/replies`);
      if (!response.ok) {
        throw new Error('Failed to fetch replies');
      }
      return response.json();
    },
    enabled: !!postId,
  });
}

export function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { content: string; parentId?: number }) => {
      const endpoint = data.parentId
        ? `/api/posts/${data.parentId}/replies`
        : '/api/posts';

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error('Failed to create post');
      }

      return response.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      if (variables.parentId) {
        queryClient.invalidateQueries({ queryKey: ['post', variables.parentId] });
        queryClient.invalidateQueries({ queryKey: ['replies', variables.parentId] });
        // Invalidate reply count for the parent post
        queryClient.invalidateQueries({ queryKey: ['reply-count', variables.parentId] });
      }
    },
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (postId: number) => {
      const response = await fetch(`/api/posts/${postId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete post');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}