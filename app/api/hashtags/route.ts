import { NextRequest, NextResponse } from 'next/server';
import { getPopularHashtags } from '@/lib/db/queries';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '10');

    const hashtags = await getPopularHashtags(limit);
    return NextResponse.json(hashtags);
  } catch (error) {
    console.error('Error fetching hashtags:', error);
    return NextResponse.json(
      { error: 'Failed to fetch hashtags' },
      { status: 500 }
    );
  }
}