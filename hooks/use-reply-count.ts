'use client';

import { useQuery } from '@tanstack/react-query';

interface ReplyCountResponse {
  count: number;
}

export function useReplyCount(postId: number) {
  return useQuery({
    queryKey: ['reply-count', postId],
    queryFn: async (): Promise<number> => {
      const response = await fetch(`/api/posts/${postId}/reply-count`);
      if (!response.ok) {
        throw new Error('Failed to fetch reply count');
      }
      const data: ReplyCountResponse = await response.json();
      return data.count;
    },
    enabled: !!postId,
    staleTime: 1000 * 60 * 5, // Consider data fresh for 5 minutes
    refetchOnWindowFocus: false, // Don't refetch on window focus for better UX
  });
}