"use client";

interface StreamingReplyCardProps {
  agentName: string;
  agentId: string;
  content: string;
  isComplete: boolean;
  error?: string;
  startedAt: Date;
  onRetry?: () => void;
}

export function StreamingReplyCard({
  agentName,
  agentId,
  content,
  isComplete,
  error,
  startedAt,
}: StreamingReplyCardProps) {
  // Debug log for StreamingReplyCard render
  console.log("[StreamingReplyCard] Rendering:", {
    agentId,
    agentName,
    isComplete,
    contentLength: content.length,
    error,
    startedAt,
  });

  return (
    <div className="py-2 transition-colors">
      {/* User Information Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <div className="size-2 bg-green-600 rounded-full animate-pulse"></div>
              <div className="text-xs  font-medium text-muted-foreground">
                @{agentId}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
