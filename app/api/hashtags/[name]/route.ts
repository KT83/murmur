import { NextRequest, NextResponse } from 'next/server';
import { getPostsByHashtag } from '@/lib/db/queries';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  try {
    const { name } = await params;
    const hashtagName = decodeURIComponent(name);
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');

    const posts = await getPostsByHashtag(hashtagName, limit, offset);
    return NextResponse.json(posts);
  } catch (error) {
    console.error('Error fetching posts by hashtag:', error);
    return NextResponse.json(
      { error: 'Failed to fetch posts by hashtag' },
      { status: 500 }
    );
  }
}