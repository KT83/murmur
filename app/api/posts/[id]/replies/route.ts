import { NextRequest, NextResponse } from "next/server";
import {
  getAllRepliesFlat,
  createPostWithHashtags,
  extractAgentMentions,
  getAgentByAgentId,
  createAgentMention,
  updateAgentMentionResponse,
  getPostById,
  getConversationThread,
} from "@/lib/db/queries";
import {
  Agent,
  createFallbackResponse,
  getAgentModel,
  getToolsForAgent,
  ConversationPost,
  buildAgentPrompt,
} from "@/lib/agents/prompt-utils";
import { z } from "zod";
import { generateText } from "ai";
import { auth } from "@clerk/nextjs/server";

const createReplySchema = z.object({
  content: z.string().min(1),
  imageUrl: z.string().url().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const parentId = parseInt(id);

    if (isNaN(parentId)) {
      return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "10");
    const offset = parseInt(searchParams.get("offset") || "0");

    const replies = await getAllRepliesFlat(parentId, limit, offset);
    return NextResponse.json(replies);
  } catch (error) {
    console.error("Error fetching replies:", error);
    return NextResponse.json(
      { error: "Failed to fetch replies" },
      { status: 500 }
    );
  }
}

async function generateAgentResponse(
  agent: Agent,
  postContent: string,
  conversationHistory?: ConversationPost[]
): Promise<string> {
  try {
    const prompt = buildAgentPrompt(postContent, conversationHistory);

    const { text } = await generateText({
      model: getAgentModel(),
      system: agent.prompt,
      prompt: prompt,
      tools: getToolsForAgent(),
    });

    return text;
  } catch (error) {
    console.error("Error generating AI response:", error);
    return createFallbackResponse(agent);
  }
}

// Function to trigger streaming agent responses
async function triggerStreamingAgentMentions(postId: number, content: string) {
  try {
    const mentionedAgentIds = extractAgentMentions(content);

    for (const agentId of mentionedAgentIds) {
      const agent = await getAgentByAgentId(agentId);
      if (!agent) continue;

      // Trigger streaming response via API call
      try {
        await fetch(
          `${
            process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
          }/api/agents/stream-response`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              postId,
              agentId: agent.agentId,
            }),
          }
        );
      } catch (streamError) {
        console.error(
          `Failed to start streaming for agent ${agentId}:`,
          streamError
        );

        // Fallback to non-streaming response
        try {
          const post = await getPostById(postId);
          if (!post) continue;

          // Get conversation thread history for this post
          const conversationHistory = await getConversationThread(post.id);

          // For agent mentions, find the original post to analyze
          // If this post has a parent (is a reply), use the parent's content as the main analysis target
          let mainContentToAnalyze = post.content;
          if (post.parentId) {
            const parentPost = await getPostById(post.parentId);
            if (parentPost && parentPost.content.trim().length > 10) {
              // Use parent post content as the main content to analyze
              mainContentToAnalyze = parentPost.content;
              console.log('[Agent Debug] Using parent post content:', parentPost.content.slice(0, 100));
            }
          }

          console.log('[Agent Debug] Final content to analyze:', mainContentToAnalyze.slice(0, 100));

          const mention = await createAgentMention({
            agentId: agent.id,
            postId: post.id,
            processedAt: new Date(),
            status: "processing",
            processingStartedAt: new Date(),
            responsePostId: null,
          });

          const responseContent = await generateAgentResponse(
            agent,
            mainContentToAnalyze,
            conversationHistory
          );

          const responsePost = await createPostWithHashtags({
            content: responseContent,
            authorId: `agent_${agent.agentId}`,
            parentId: post.id,
          });

          await updateAgentMentionResponse(mention.id, responsePost.id);
        } catch (fallbackError) {
          console.error("Fallback response generation failed:", fallbackError);
        }
      }
    }
  } catch (error) {
    console.error("Error processing agent mentions:", error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const parentId = parseInt(id);

    if (isNaN(parentId)) {
      return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
    }

    const body = await request.json();
    const validated = createReplySchema.parse(body);

    const reply = await createPostWithHashtags({
      content: validated.content,
      authorId: userId,
      imageUrl: validated.imageUrl,
      parentId,
    });

    // Trigger streaming agent mentions in background (don't await to avoid blocking the response)
    setImmediate(() => {
      triggerStreamingAgentMentions(reply.id, validated.content);
    });

    return NextResponse.json(reply, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.issues },
        { status: 400 }
      );
    }

    console.error("Error creating reply:", error);
    return NextResponse.json(
      { error: "Failed to create reply" },
      { status: 500 }
    );
  }
}
