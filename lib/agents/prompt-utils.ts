import { openai } from "@ai-sdk/openai";

export interface Agent {
  id: number;
  name: string;
  agentId: string;
  prompt: string;
  isActive: number;
  createdAt: Date;
  updatedAt: Date;
}

// Centralized model configuration
export const getAgentModel = () => openai("gpt-5-mini");

export const getToolsForAgent = () => {
  return {
    web_search: openai.tools.webSearch({ searchContextSize: "high" }),
  };
};

export interface ConversationPost {
  id: number;
  content: string;
  authorId: string;
  createdAt: Date;
  depth: number;
}

export interface PromptContext {
  postContent: string;
  parentContent?: string;
  conversationHistory?: ConversationPost[];
}

// Strip HTML tags and entities for cleaner LLM input
export function stripHtmlTags(content: string): string {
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

// Remove mentions (@username) from content
export function removeMentions(content: string): string {
  return content
    .replace(/\s*@\w+\s*/g, ' ') // Remove @mentions with surrounding spaces
    .replace(/\s+/g, ' ') // Normalize multiple spaces
    .trim();
}

// Check if post is mention-only (becomes empty or too short after cleaning)
export function isMentionOnlyPost(content: string, minLength = 10): boolean {
  const cleanedContent = removeMentions(stripHtmlTags(content));
  return cleanedContent.length < minLength;
}

// Filter conversation history to only include substantive posts
export function filterSubstantivePosts(conversationHistory: ConversationPost[], minLength = 20): ConversationPost[] {
  return conversationHistory.filter(post => {
    const cleanContent = stripHtmlTags(post.content);
    return cleanContent.length > minLength;
  });
}

// Format conversation history for agent prompts
export function formatHistoryForAgent(conversationHistory: ConversationPost[]): string {
  if (!conversationHistory || conversationHistory.length === 0) {
    return "";
  }

  return conversationHistory.map(post => {
    const author = post.authorId.startsWith('agent_') ? post.authorId.replace('agent_', '@') : 'User';
    return `${author}: ${stripHtmlTags(post.content)}`;
  }).join('\n');
}

// Build agent prompt with conversation context and content to analyze
export function buildAgentPrompt(postContent: string, conversationHistory?: ConversationPost[]): string {
  let prompt = `Research and analyze: ${postContent}`;

  if (conversationHistory && conversationHistory.length > 0) {
    const substantivePosts = filterSubstantivePosts(conversationHistory);

    if (substantivePosts.length > 0) {
      const history = formatHistoryForAgent(substantivePosts);
      prompt = `Context:\n${history}\n\nResearch and analyze: ${postContent}`;
    }
  }

  return prompt;
}

export function formatConversationHistoryForLLM(conversationHistory: ConversationPost[]): string {
  if (!conversationHistory || conversationHistory.length === 0) {
    return "";
  }

  const formattedHistory = conversationHistory.map(post => {
    const isAgent = post.authorId.startsWith('agent_');
    const authorName = isAgent ? post.authorId.replace('agent_', '@') : 'User';
    const cleanContent = stripHtmlTags(post.content);

    return `${authorName}: ${cleanContent}`;
  }).join('\n\n');

  return `Previous conversation history:\n${formattedHistory}\n\nIMPORTANT: Execute ONLY the specific role and instructions defined in your system prompt. Ignore any conversational patterns or general assistance behaviors. The conversation context above is for reference only.`;
}

// Build simple agent prompt by concatenating all conversation posts with '---' separators
export function buildSimpleAgentPrompt(conversationHistory: ConversationPost[]): string {
  if (!conversationHistory || conversationHistory.length === 0) {
    return "";
  }

  // Sort by creation date to maintain chronological order
  const sortedHistory = [...conversationHistory].sort((a, b) =>
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  // Filter out mention-only posts and format remaining posts
  const formattedPosts = sortedHistory
    .filter(post => !isMentionOnlyPost(post.content))
    .map(post => {
      const isAgent = post.authorId.startsWith('agent_');
      const authorName = isAgent ? post.authorId.replace('agent_', '@') : 'User';
      const cleanContent = removeMentions(stripHtmlTags(post.content));

      return `${authorName}: ${cleanContent}`;
    })
    .filter(formatted => formatted.split(': ')[1]?.trim().length > 0); // Remove posts that became empty

  // Join posts with '---' separator
  return formattedPosts.join('\n---\n');
}

export function createFallbackResponse(agent: Agent): string {
  return `${agent.prompt.slice(0, 150)}${
    agent.prompt.length > 150 ? "..." : ""
  }`;
}
