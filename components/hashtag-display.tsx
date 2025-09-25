'use client';

import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { Hashtag } from '@/lib/db/schema';
import { Skeleton } from '@/components/ui/skeleton';

export function HashtagDisplay() {
  const { data: hashtags, isLoading } = useQuery({
    queryKey: ['hashtags'],
    queryFn: async (): Promise<Hashtag[]> => {
      const response = await fetch('/api/hashtags?limit=10');
      if (!response.ok) {
        throw new Error('Failed to fetch hashtags');
      }
      return response.json();
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Trending</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex justify-between items-center">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-5 w-8" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!hashtags || hashtags.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Trending</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500 text-sm">No trending hashtags yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Trending</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {hashtags.map((hashtag) => (
          <div key={hashtag.id}>
            <Link
              href={`/hashtag/${encodeURIComponent(hashtag.name)}`}
              className="text-blue-500 hover:underline font-medium"
            >
              #{hashtag.name}
            </Link>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}