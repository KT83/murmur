import { NextRequest, NextResponse } from "next/server";
import {
  getTimeline,
  createPostWithHashtags,
} from "@/lib/db/queries";
import { z } from "zod";
import { auth } from "@clerk/nextjs/server";

const createPostSchema = z.object({
  content: z.string().min(1),
  imageUrl: z.string().url().optional(),
  parentId: z.number().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = parseInt(searchParams.get("offset") || "0");

    const posts = await getTimeline(limit, offset);
    return NextResponse.json(posts);
  } catch (error) {
    console.error("Error fetching posts:", error);
    return NextResponse.json(
      { error: "Failed to fetch posts" },
      { status: 500 }
    );
  }
}


export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const validated = createPostSchema.parse(body);

    const post = await createPostWithHashtags({
      content: validated.content,
      authorId: userId,
      imageUrl: validated.imageUrl,
      parentId: validated.parentId,
    });


    return NextResponse.json(post, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.issues },
        { status: 400 }
      );
    }

    console.error("Error creating post:", error);
    return NextResponse.json(
      { error: "Failed to create post" },
      { status: 500 }
    );
  }
}
