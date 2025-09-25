import { NextRequest, NextResponse } from "next/server";
import { getPostById } from "@/lib/db/queries";
import { z } from "zod";

const paramsSchema = z.object({
  id: z.string().transform(Number),
});

/**
 * Checks if a post is an agent's question that expects a reply.
 */
async function isAgentQuestion(postId: number): Promise<{
  isQuestion: boolean;
  agentId?: string;
  agentDisplayId?: string;
}> {
  const post = await getPostById(postId);

  if (!post) {
    return { isQuestion: false };
  }

  // Check if the post is from an agent (authorId starts with "agent_")
  const isFromAgent = post.authorId.startsWith("agent_");

  if (!isFromAgent) {
    return { isQuestion: false };
  }

  // Extract agent ID from authorId (remove "agent_" prefix)
  const agentDisplayId = post.authorId.replace("agent_", "");

  // Strip HTML tags to get plain text content
  const stripHtmlTags = (content: string): string => {
    return content
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/&nbsp;/g, ' ') // Replace non-breaking spaces
      .replace(/&amp;/g, '&') // Replace HTML entities
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();
  };

  const plainTextContent = stripHtmlTags(post.content).toLowerCase();

  // Question patterns to detect
  const questionPatterns = [
    /\?/, // Contains question mark
    /^(what|how|why|when|where|who|which|can|could|would|should|do|does|did|is|are|was|were|will|have|has|had)\b/,
    /(what|how|why|when|where|who|which|can|could|would|should|do|does|did|is|are|was|were|will|have|has|had)\b.*\?/,
    /(tell me|let me know|could you|would you|can you|please)/,
  ];

  const isQuestion = questionPatterns.some(pattern => pattern.test(plainTextContent));

  return {
    isQuestion,
    agentId: isQuestion ? agentDisplayId : undefined,
    agentDisplayId: isQuestion ? agentDisplayId : undefined,
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const { id } = paramsSchema.parse(resolvedParams);
    const result = await isAgentQuestion(id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid post ID", details: error.issues },
        { status: 400 }
      );
    }

    console.error("Error checking if post is agent question:", error);
    return NextResponse.json(
      { error: "Failed to check post" },
      { status: 500 }
    );
  }
}