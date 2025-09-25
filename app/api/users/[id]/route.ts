import { NextRequest, NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { getAgentByAgentId } from "@/lib/db/queries";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 }
      );
    }

    // Handle agent responses
    if (id.startsWith("agent_")) {
      const agentId = id.replace("agent_", "");

      try {
        // Directly query database for agent info
        const agent = await getAgentByAgentId(agentId);

        if (agent) {
          return NextResponse.json({
            id,
            firstName: agent.name,
            lastName: "",
            username: agentId,
            imageUrl: null, // No image for agents
            isAgent: true,
          });
        }
      } catch (error) {
        console.error("Failed to fetch agent details from database:", error);
      }

      // Fallback if agent not found
      return NextResponse.json({
        id,
        firstName: agentId,
        lastName: "",
        username: agentId,
        imageUrl: null, // No image for agents
        isAgent: true,
      });
    }

    const client = await clerkClient();
    const user = await client.users.getUser(id);

    return NextResponse.json({
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      imageUrl: user.imageUrl,
      emailAddresses: user.emailAddresses,
    });
  } catch (error) {
    console.error("Error fetching user:", error);
    return NextResponse.json(
      { error: "Failed to fetch user" },
      { status: 500 }
    );
  }
}