"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroupAction,
} from "@/components/ui/sidebar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Bot, Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { AgentForm } from "@/components/agent-form";
import { toast } from "sonner";

interface Agent {
  id: number;
  name: string;
  agentId: string;
  prompt: string;
  isActive: number;
  createdAt: string;
  updatedAt: string;
}

interface SidebarAgentsProps {
  onAgentClick?: (agentId: string) => void;
}

export function SidebarAgents({ onAgentClick }: SidebarAgentsProps) {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const queryClient = useQueryClient();

  const { data: agents, isLoading } = useQuery({
    queryKey: ["agents-sidebar"],
    queryFn: async (): Promise<Agent[]> => {
      const response = await fetch("/api/agents?limit=20");
      if (!response.ok) {
        throw new Error("Failed to fetch agents");
      }
      return response.json();
    },
  });

  const handleAgentClick = (agentId: string) => {
    if (onAgentClick) {
      onAgentClick(agentId);
    } else {
      // Find the agent and open edit modal
      const agent = agents?.find((a) => a.agentId === agentId);
      if (agent) {
        setEditingAgent(agent);
      }
    }
  };

  if (isLoading) {
    return (
      <SidebarGroup>
        <SidebarGroupLabel>
          <Bot className="h-4 w-4" />
          Agents
        </SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {Array.from({ length: 8 }, (_, i) => (
              <SidebarMenuItem key={i}>
                <div className="px-2 py-0.5">
                  <Skeleton className="h-3 w-16" />
                </div>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    );
  }

  if (!agents || agents.length === 0) {
    return (
      <SidebarGroup>
        <SidebarGroupLabel>
          <Bot className="h-4 w-4" />
          Agents
        </SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {/* Create New Agent Button */}
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={() => setIsCreateDialogOpen(true)}
                className="text-muted-foreground hover:text-foreground"
              >
                <Plus className="h-3 w-3" />
                <span className="text-sm">Create Agent</span>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <div className="px-2 py-1 text-xs text-muted-foreground">
                No agents yet
              </div>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    );
  }

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Agents</SidebarGroupLabel>
      <SidebarGroupAction onClick={() => setIsCreateDialogOpen(true)}>
        <Plus className="" />
      </SidebarGroupAction>
      <SidebarGroupContent>
        <SidebarMenu>
          {/* Agent List */}
          {agents.map((agent) => (
            <SidebarMenuItem key={agent.id}>
              <div
                className="cursor-pointer hover:bg-accent px-2 flex flex-col items-start gap-1 w-full"
                onClick={() => handleAgentClick(agent.agentId)}
              >
                <p className="text-blue-600 font-medium truncate text-sm">
                  @{agent.agentId}
                </p>
                <p className="text-xs truncate text-muted-foreground w-full">
                  {agent.prompt}
                </p>
              </div>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>

      {/* Create Agent Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Agent</DialogTitle>
          </DialogHeader>
          <AgentForm
            onSuccess={() => {
              setIsCreateDialogOpen(false);
              queryClient.invalidateQueries({ queryKey: ["agents-sidebar"] });
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Agent Dialog */}
      <Dialog open={!!editingAgent} onOpenChange={() => setEditingAgent(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Agent</DialogTitle>
          </DialogHeader>
          {editingAgent && (
            <AgentForm
              agent={editingAgent}
              onSuccess={() => {
                setEditingAgent(null);
                queryClient.invalidateQueries({ queryKey: ["agents-sidebar"] });
              }}
              onDelete={() => {
                setEditingAgent(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </SidebarGroup>
  );
}
