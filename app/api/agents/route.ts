import { NextRequest, NextResponse } from 'next/server';
import { getAllAgents, createAgent } from '@/lib/db/queries';
import { z } from 'zod';
import { auth } from '@clerk/nextjs/server';

const createAgentSchema = z.object({
  name: z.string().min(1).max(100),
  agentId: z.string().min(1).max(50).regex(/^[a-zA-Z0-9_]+$/, 'Agent ID can only contain letters, numbers, and underscores'),
  prompt: z.string().min(1).max(2000),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const agentId = searchParams.get('agentId');
    const limit = searchParams.get('limit');

    // For specific agentId queries, don't require authentication (needed for agent info lookup)
    if (!agentId) {
      const { userId } = await auth();

      if (!userId) {
        return NextResponse.json(
          { error: 'Unauthorized' },
          { status: 401 }
        );
      }
    }

    const agents = await getAllAgents();

    // Filter by agentId if specified
    if (agentId) {
      const filteredAgents = agents.filter(agent => agent.agentId === agentId);
      return NextResponse.json(filteredAgents);
    }

    // Apply limit if specified
    const limitedAgents = limit ? agents.slice(0, parseInt(limit)) : agents;
    return NextResponse.json(limitedAgents);
  } catch (error) {
    console.error('Error fetching agents:', error);
    return NextResponse.json(
      { error: 'Failed to fetch agents' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const validated = createAgentSchema.parse(body);

    const agent = await createAgent({
      name: validated.name,
      agentId: validated.agentId.toLowerCase(),
      prompt: validated.prompt,
      createdBy: userId,
      isActive: 1,
    });

    return NextResponse.json(agent, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.issues },
        { status: 400 }
      );
    }

    console.error('Error creating agent:', error);
    return NextResponse.json(
      { error: 'Failed to create agent' },
      { status: 500 }
    );
  }
}