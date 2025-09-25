'use client';

import { useQuery } from '@tanstack/react-query';
import { Hashtag, Post } from '@/lib/db/schema';

export function useHashtags(limit = 10) {
  return useQuery({
    queryKey: ['hashtags', limit],
    queryFn: async (): Promise<Hashtag[]> => {
      const response = await fetch(`/api/hashtags?limit=${limit}`);
      if (!response.ok) {
        throw new Error('Failed to fetch hashtags');
      }
      return response.json();
    },
  });
}

export function usePostsByHashtag(hashtagName: string) {
  return useQuery({
    queryKey: ['hashtag', hashtagName],
    queryFn: async (): Promise<Post[]> => {
      const response = await fetch(`/api/hashtags/${encodeURIComponent(hashtagName)}`);
      if (!response.ok) {
        throw new Error('Failed to fetch posts by hashtag');
      }
      return response.json();
    },
    enabled: !!hashtagName,
  });
}