import { Post } from '@/lib/db/schema';

export interface ThreadData {
  rootPost: Post & {
    hashtags?: Array<{ id: number; name: string; createdAt: Date }>;
    attachments?: Array<{
      id: number;
      postId: number;
      fileName: string;
      fileUrl: string;
      fileType: string;
      fileSize: number;
      createdAt: Date;
    }>;
    replies?: Post[];
  };
  replies: Array<Post & {
    depth?: number;
    isAgentResponse?: boolean;
    agentName?: string;
    agentDisplayId?: string;
    replyingTo?: {
      id: number;
      content: string;
    };
  }>;
}

function stripHtmlTags(content: string): string {
  return content
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/&nbsp;/g, ' ') // Replace non-breaking spaces
    .replace(/&amp;/g, '&') // Replace HTML entities
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function formatPostForMarkdown(post: Post, depth: number = 0): string {
  const content = stripHtmlTags(post.content);
  const authorDisplay = post.authorId.startsWith('agent_')
    ? `@${post.authorId.replace('agent_', '')}`
    : `User ${post.authorId}`;

  const date = new Date(post.createdAt).toLocaleString('ja-JP');
  const indent = '> '.repeat(depth);

  return `${indent}**${authorDisplay}** (${date})\n${indent}${content}`;
}

export function convertThreadToMarkdown(threadData: ThreadData): string {
  const { rootPost, replies } = threadData;

  // Start with the root post
  let markdown = formatPostForMarkdown(rootPost, 0);

  if (replies && replies.length > 0) {
    markdown += '\n\n---\n\n';

    // Sort replies by creation time to maintain chronological order
    const sortedReplies = [...replies].sort((a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    // Add each reply with proper indentation based on depth
    sortedReplies.forEach((reply, index) => {
      const depth = reply.depth || 1;
      const replyMarkdown = formatPostForMarkdown(reply, depth);

      if (index > 0) {
        markdown += '\n\n';
      }
      markdown += replyMarkdown;
    });
  }

  return markdown;
}

export function copyToClipboard(text: string): Promise<boolean> {
  if (!navigator.clipboard) {
    // Fallback for older browsers
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    try {
      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);
      return Promise.resolve(successful);
    } catch {
      document.body.removeChild(textArea);
      return Promise.resolve(false);
    }
  }

  return navigator.clipboard.writeText(text)
    .then(() => true)
    .catch(() => false);
}