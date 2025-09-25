import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { posts } from '@/lib/db/schema';
import { eq, count } from 'drizzle-orm';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const postId = parseInt(id);

    if (isNaN(postId)) {
      return NextResponse.json(
        { error: 'Invalid post ID' },
        { status: 400 }
      );
    }

    // Count all replies to this post
    const result = await db
      .select({ count: count() })
      .from(posts)
      .where(eq(posts.parentId, postId));

    const replyCount = result[0]?.count || 0;

    return NextResponse.json({ count: replyCount });
  } catch (error) {
    console.error('Error fetching reply count:', error);
    return NextResponse.json(
      { error: 'Failed to fetch reply count' },
      { status: 500 }
    );
  }
}