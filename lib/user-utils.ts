interface UserInfo {
  firstName?: string | null;
  lastName?: string | null;
  username?: string | null;
  imageUrl?: string | null;
  isAgent?: boolean;
}

export function getUserDisplayName(userInfo: UserInfo | null | undefined, isLoading: boolean): string {
  if (isLoading) return "Loading...";
  if (!userInfo) return "Unknown User";

  if (userInfo.isAgent) {
    return userInfo.firstName || userInfo.username || "AI Agent";
  }

  if (userInfo.firstName || userInfo.lastName) {
    return `${userInfo.firstName || ""} ${userInfo.lastName || ""}`.trim();
  }

  return userInfo.username || "Unknown User";
}

export function getAgentId(userInfo: UserInfo | null | undefined): string | null {
  if (userInfo?.isAgent) {
    return `@${userInfo.username}`;
  }
  return null;
}

export function getUserInitials(userInfo: UserInfo | null | undefined): string {
  if (!userInfo) return "?";

  if (userInfo.isAgent) {
    return userInfo.username?.charAt(0).toUpperCase() || "A";
  }

  const firstName = userInfo.firstName || "";
  const lastName = userInfo.lastName || "";

  if (firstName && lastName) {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  }

  if (firstName) {
    return firstName.charAt(0).toUpperCase();
  }

  if (userInfo.username) {
    return userInfo.username.charAt(0).toUpperCase();
  }

  return "?";
}

export function processContentForMarkdown(content: string): string {
  return content
    .replace(/@(\w+)/g, '<span class="text-blue-600 font-medium">$&</span>');
}

export function processContentWithHashtags(content: string): Array<{ type: 'text' | 'hashtag'; content: string; url?: string }> {
  const parts: Array<{ type: 'text' | 'hashtag'; content: string; url?: string }> = [];
  const regex = /#(\w+)/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(content)) !== null) {
    // Add text before hashtag
    if (match.index > lastIndex) {
      const textContent = content.slice(lastIndex, match.index);
      if (textContent) {
        parts.push({ type: 'text', content: textContent });
      }
    }

    // Add hashtag
    parts.push({
      type: 'hashtag',
      content: match[0],
      url: `/hashtag/${match[1]}`
    });

    lastIndex = regex.lastIndex;
  }

  // Add remaining text
  if (lastIndex < content.length) {
    const textContent = content.slice(lastIndex);
    if (textContent) {
      parts.push({ type: 'text', content: textContent });
    }
  }

  return parts;
}