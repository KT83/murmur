import { NextRequest } from "next/server";
import {
  getAgentByAgentId,
  createAgentMention,
  updateAgentMentionResponse,
  updateAgentMentionStatus,
  getPostById,
  createPostWithHashtags,
  getConversationThread,
} from "@/lib/db/queries";
import {
  Agent,
  getAgentModel,
  getToolsForAgent,
  ConversationPost,
  buildSimpleAgentPrompt,
} from "@/lib/agents/prompt-utils";
import { z } from "zod";
import { streamText } from "ai";

const streamResponseSchema = z.object({
  postId: z.number().int().positive(),
  agentId: z.string().min(1).max(50),
});

const getStreamResponseSchema = z.object({
  postId: z.string().transform(Number),
  agentId: z.string().min(1).max(50),
});

async function createStreamingResponse(
  agent: Agent,
  conversationHistory: ConversationPost[]
) {
  const conversationText = buildSimpleAgentPrompt(conversationHistory);

  // Combine agent.prompt with conversation history
  const fullPrompt = conversationText
    ? `${agent.prompt}\n\n${conversationText}`
    : agent.prompt;

  return streamText({
    model: getAgentModel(),
    prompt: fullPrompt,
    tools: getToolsForAgent(),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { postId, agentId } = streamResponseSchema.parse(body);

    // Get the agent
    const agent = await getAgentByAgentId(agentId);
    if (!agent) {
      return new Response(JSON.stringify({ error: "Agent not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Get the post that mentioned the agent
    const post = await getPostById(postId);
    if (!post) {
      return new Response(JSON.stringify({ error: "Post not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Get conversation thread history for this post
    const conversationHistory = await getConversationThread(post.id);


    // Create agent mention record with processing status
    const mention = await createAgentMention({
      agentId: agent.id,
      postId: post.id,
      processedAt: new Date(),
      status: "processing",
      processingStartedAt: new Date(),
      responsePostId: null,
    });

    // Create streaming response with conversation context
    const result = await createStreamingResponse(
      agent,
      conversationHistory
    );

    // Create readable stream for SSE
    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Send initial event with mention info
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "start",
                mentionId: mention.id,
                agentName: agent.name,
                agentId: agent.agentId,
              })}\n\n`
            )
          );

          let fullContent = "";

          // Stream the AI response
          for await (const delta of result.textStream) {
            fullContent += delta;
            controller.enqueue(
              new TextEncoder().encode(
                `data: ${JSON.stringify({
                  type: "content",
                  mentionId: mention.id,
                  delta,
                  fullContent,
                })}\n\n`
              )
            );
          }

          // Create response post with the full content
          const responsePost = await createPostWithHashtags({
            content: fullContent,
            authorId: `agent_${agent.agentId}`,
            parentId: post.id,
          });

          // Update mention record with response post ID
          await updateAgentMentionResponse(mention.id, responsePost.id);

          // Send completion event
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "complete",
                mentionId: mention.id,
                responsePost,
              })}\n\n`
            )
          );

          controller.close();
        } catch (error) {
          console.error("Streaming error:", error);

          // Update mention status to error
          await updateAgentMentionStatus(mention.id, "error");

          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({
                type: "error",
                mentionId: mention.id,
                error: "Failed to generate response",
              })}\n\n`
            )
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return new Response(
        JSON.stringify({
          error: "Invalid request data",
          details: error.issues,
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    console.error("Error processing streaming mention:", error);
    return new Response(
      JSON.stringify({ error: "Failed to process mention" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  try {
    // Validate parameters but don't use them in this simplified endpoint
    getStreamResponseSchema.parse({
      postId: searchParams.get("postId"),
      agentId: searchParams.get("agentId"),
    });

    // This is a simplified streaming endpoint for EventSource
    // The actual processing should be triggered by the POST endpoint
    const stream = new ReadableStream({
      start(controller) {
        // Send a keep-alive ping every 30 seconds
        const interval = setInterval(() => {
          controller.enqueue(new TextEncoder().encode(`: keep-alive\n\n`));
        }, 30000);

        // Clean up on close
        return () => {
          clearInterval(interval);
        };
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });
  } catch (error) {
    console.error("Error in GET stream endpoint:", error);
    return new Response(JSON.stringify({ error: "Invalid parameters" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
}
