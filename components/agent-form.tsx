'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

interface Agent {
  id: number;
  name: string;
  agentId: string;
  prompt: string;
  isActive: number;
  createdAt: string;
  updatedAt: string;
}

interface AgentFormProps {
  agent?: Agent;
  onSuccess?: () => void;
  onDelete?: () => void;
}

export function AgentForm({ agent, onSuccess, onDelete }: AgentFormProps) {
  const [name, setName] = useState(agent?.name || '');
  const [agentId, setAgentId] = useState(agent?.agentId || '');
  const [prompt, setPrompt] = useState(agent?.prompt || '');
  const queryClient = useQueryClient();

  useEffect(() => {
    if (agent) {
      setName(agent.name);
      setAgentId(agent.agentId);
      setPrompt(agent.prompt);
    }
  }, [agent]);

  const createAgentMutation = useMutation({
    mutationFn: async (data: { name: string; agentId: string; prompt: string }) => {
      const response = await fetch('/api/agents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create agent');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agents'] });
      toast.success('Agent created successfully');
      setName('');
      setAgentId('');
      setPrompt('');
      onSuccess?.();
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const updateAgentMutation = useMutation({
    mutationFn: async (data: { name: string; agentId: string; prompt: string }) => {
      if (!agent) return;

      const response = await fetch(`/api/agents/${agent.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update agent');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agents'] });
      toast.success('Agent updated successfully');
      onSuccess?.();
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const deleteAgentMutation = useMutation({
    mutationFn: async () => {
      if (!agent) return;

      const response = await fetch(`/api/agents/${agent.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to delete agent');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agents'] });
      queryClient.invalidateQueries({ queryKey: ['agents-sidebar'] });
      toast.success('Agent deleted successfully');
      onDelete?.();
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !agentId.trim() || !prompt.trim()) {
      toast.error('Please fill in all fields');
      return;
    }

    const data = { name: name.trim(), agentId: agentId.trim(), prompt: prompt.trim() };

    if (agent) {
      updateAgentMutation.mutate(data);
    } else {
      createAgentMutation.mutate(data);
    }
  };

  const handleDelete = () => {
    if (!agent) return;
    if (confirm(`Are you sure you want to delete @${agent.agentId}?`)) {
      deleteAgentMutation.mutate();
    }
  };

  const isLoading = createAgentMutation.isPending || updateAgentMutation.isPending || deleteAgentMutation.isPending;

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <ScrollArea className="max-h-[60vh] pr-4">
            <div className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="name">Agent Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Code Assistant"
                  maxLength={100}
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="agentId">Agent ID</Label>
                <div className="flex">
                  <span className="inline-flex items-center px-3 text-sm text-gray-500 bg-gray-50 border border-r-0 border-gray-300 rounded-l-md">
                    @
                  </span>
                  <Input
                    id="agentId"
                    value={agentId}
                    onChange={(e) => setAgentId(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                    placeholder="e.g. codehelper"
                    maxLength={50}
                    className="rounded-l-none"
                    disabled={isLoading}
                  />
                </div>
                <p className="text-xs text-gray-500">
                  Only letters, numbers, and underscores allowed. This will be used for @mentions.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="prompt">Agent Prompt</Label>
                <Textarea
                  id="prompt"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe how this agent should behave and respond..."
                  maxLength={2000}
                  className="min-h-[150px] max-h-[300px] resize-none overflow-y-auto"
                  disabled={isLoading}
                />
                <div className="flex justify-between">
                  <p className="text-xs text-gray-500">
                    This prompt will guide the agent&apos;s responses when mentioned.
                  </p>
                  <span className="text-xs text-gray-500">
                    {prompt.length}/2000
                  </span>
                </div>
              </div>
            </div>
          </ScrollArea>

          <div className="flex gap-3 pt-4 border-t">
            <Button
              type="submit"
              disabled={isLoading || !name.trim() || !agentId.trim() || !prompt.trim()}
              className="flex-1"
            >
              {isLoading ? 'Saving...' : agent ? 'Update Agent' : 'Create Agent'}
            </Button>
            {agent && (
              <Button
                type="button"
                variant="destructive"
                onClick={handleDelete}
                disabled={isLoading}
                className="px-4"
              >
                Delete
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}