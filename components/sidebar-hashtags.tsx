'use client';

import { useQuery } from '@tanstack/react-query';
import { SidebarGroup, SidebarGroupLabel, SidebarGroupContent, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar';
import { Hash } from 'lucide-react';
import Link from 'next/link';
import { Hashtag } from '@/lib/db/schema';
import { Skeleton } from '@/components/ui/skeleton';

export function SidebarHashtags() {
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
      <SidebarGroup>
        <SidebarGroupLabel>
          <Hash className="h-4 w-4" />
          Tags
        </SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {Array.from({ length: 5 }, (_, i) => (
              <SidebarMenuItem key={i}>
                <div className="flex justify-between items-center px-2 py-1">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-4 w-6" />
                </div>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    );
  }

  if (!hashtags || hashtags.length === 0) {
    return (
      <SidebarGroup>
        <SidebarGroupLabel>
          <Hash className="h-4 w-4" />
          Tags
        </SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <div className="px-2 py-1 text-xs text-muted-foreground">
                No tags yet
              </div>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    );
  }

  return (
    <SidebarGroup>
      <SidebarGroupLabel>
        <Hash className="h-4 w-4" />
        Tags
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {hashtags.map((hashtag) => (
            <SidebarMenuItem key={hashtag.id}>
              <SidebarMenuButton asChild>
                <Link href={`/hashtag/${encodeURIComponent(hashtag.name)}`}>
                  <span>#{hashtag.name}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}