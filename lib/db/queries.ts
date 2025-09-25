import { desc, eq, and, sql, count, asc } from "drizzle-orm";
import { db } from "./index";
import { posts, hashtags, postHashtags, attachments, agents, agentMentions, type NewPost, type NewAgent, type NewAgentMention } from "./schema";

// Timeline queries
export async function getTimeline(limit = 20, offset = 0) {
  return await db
    .select({
      id: posts.id,
      content: posts.content,
      authorId: posts.authorId,
      imageUrl: posts.imageUrl,
      parentId: posts.parentId,
      createdAt: posts.createdAt,
      updatedAt: posts.updatedAt,
    })
    .from(posts)
    .where(sql`${posts.parentId} IS NULL`)
    .orderBy(desc(posts.createdAt))
    .limit(limit)
    .offset(offset);
}

// Post queries
export async function getPostById(id: number) {
  const result = await db
    .select()
    .from(posts)
    .where(eq(posts.id, id))
    .limit(1);

  return result[0] || null;
}

export async function getPostWithDetails(id: number) {
  const post = await db
    .select()
    .from(posts)
    .where(eq(posts.id, id))
    .limit(1);

  if (!post[0]) return null;

  const relatedHashtags = await db
    .select({
      id: hashtags.id,
      name: hashtags.name,
      createdAt: hashtags.createdAt,
    })
    .from(postHashtags)
    .innerJoin(hashtags, eq(postHashtags.hashtagId, hashtags.id))
    .where(eq(postHashtags.postId, id));

  const postAttachments = await db
    .select()
    .from(attachments)
    .where(eq(attachments.postId, id));

  const replies = await db
    .select()
    .from(posts)
    .where(eq(posts.parentId, id))
    .orderBy(asc(posts.createdAt))
    .limit(10);

  return {
    ...post[0],
    hashtags: relatedHashtags,
    attachments: postAttachments,
    replies,
  };
}

export async function getReplies(parentId: number, limit = 10, offset = 0) {
  const replies = await db
    .select()
    .from(posts)
    .where(eq(posts.parentId, parentId))
    .orderBy(asc(posts.createdAt))
    .limit(limit)
    .offset(offset);

  // For each reply, check if it's an agent response
  const repliesWithAgentInfo = await Promise.all(
    replies.map(async (reply) => {
      // Check if this post is a response to an agent mention
      const agentMention = await db
        .select({
          agentId: agentMentions.agentId,
          agentName: agents.name,
          agentDisplayId: agents.agentId,
        })
        .from(agentMentions)
        .innerJoin(agents, eq(agentMentions.agentId, agents.id))
        .where(eq(agentMentions.responsePostId, reply.id))
        .limit(1);

      return {
        ...reply,
        isAgentResponse: agentMention.length > 0,
        agentName: agentMention.length > 0 ? agentMention[0].agentName : undefined,
        agentDisplayId: agentMention.length > 0 ? agentMention[0].agentDisplayId : undefined,
      };
    })
  );

  return repliesWithAgentInfo;
}

// Get all replies for a root post in flat structure (all descendants)
export async function getAllRepliesFlat(rootPostId: number, limit = 50, offset = 0) {
  // Use recursive CTE to get all descendants
  const allReplies = await db.execute(sql`
    WITH RECURSIVE reply_tree AS (
      -- Base case: direct replies to the root post
      SELECT id, content, author_id, image_url, parent_id, created_at, updated_at, 0 as depth
      FROM posts
      WHERE parent_id = ${rootPostId}

      UNION ALL

      -- Recursive case: replies to replies
      SELECT p.id, p.content, p.author_id, p.image_url, p.parent_id, p.created_at, p.updated_at, rt.depth + 1
      FROM posts p
      INNER JOIN reply_tree rt ON p.parent_id = rt.id
      WHERE rt.depth < 10 -- Prevent infinite recursion
    )
    SELECT * FROM reply_tree
    ORDER BY created_at ASC
    LIMIT ${limit} OFFSET ${offset}
  `);

  // Define the reply type based on the database structure
  interface ReplyRow {
    id: number;
    content: string;
    author_id: string;
    image_url: string | null;
    parent_id: number;
    created_at: Date;
    updated_at: Date;
    depth: number;
  }

  // For each reply, check if it's an agent response and get parent info
  const repliesWithInfo = await Promise.all(
    (allReplies.rows as unknown as ReplyRow[]).map(async (reply: ReplyRow) => {
      // Check if this post is a response to an agent mention
      const agentMention = await db
        .select({
          agentId: agentMentions.agentId,
          agentName: agents.name,
          agentDisplayId: agents.agentId,
        })
        .from(agentMentions)
        .innerJoin(agents, eq(agentMentions.agentId, agents.id))
        .where(eq(agentMentions.responsePostId, reply.id))
        .limit(1);

      // Get parent post info for displaying who this is replying to
      let replyingTo = null;
      if (reply.parent_id && reply.parent_id !== rootPostId) {
        const parentPost = await db
          .select({ id: posts.id, content: posts.content })
          .from(posts)
          .where(eq(posts.id, reply.parent_id))
          .limit(1);

        if (parentPost[0]) {
          // Strip HTML tags from parent content for display
          const stripHtmlTags = (content: string) => {
            return content
              .replace(/<[^>]*>/g, '') // Remove HTML tags
              .replace(/&nbsp;/g, ' ') // Replace non-breaking spaces
              .replace(/&amp;/g, '&') // Replace HTML entities
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/&#39;/g, "'")
              .trim();
          };

          const plainTextContent = stripHtmlTags(parentPost[0].content);
          replyingTo = {
            id: parentPost[0].id,
            content: plainTextContent.slice(0, 50) + (plainTextContent.length > 50 ? '...' : '')
          };
        }
      }

      return {
        id: reply.id,
        content: reply.content,
        authorId: reply.author_id,
        imageUrl: reply.image_url,
        parentId: reply.parent_id,
        createdAt: reply.created_at,
        updatedAt: reply.updated_at,
        depth: reply.depth,
        isAgentResponse: agentMention.length > 0,
        agentName: agentMention.length > 0 ? agentMention[0].agentName : undefined,
        agentDisplayId: agentMention.length > 0 ? agentMention[0].agentDisplayId : undefined,
        replyingTo: replyingTo,
      };
    })
  );

  return repliesWithInfo;
}

// Get full thread (root post + all replies) for markdown export
export async function getFullThread(rootPostId: number) {
  // Get the root post
  const rootPost = await getPostWithDetails(rootPostId);
  if (!rootPost) return null;

  // Get all replies in the thread
  const replies = await getAllRepliesFlat(rootPostId, 1000, 0); // Get up to 1000 replies

  return {
    rootPost,
    replies,
  };
}

// Create post
export async function createPost(data: Omit<NewPost, 'id' | 'createdAt' | 'updatedAt'>) {
  const result = await db.insert(posts).values({
    ...data,
    createdAt: new Date(),
    updatedAt: new Date(),
  }).returning();

  return result[0];
}

// Update post
export async function updatePost(id: number, data: Partial<Omit<NewPost, 'id' | 'createdAt'>>) {
  const result = await db
    .update(posts)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(posts.id, id))
    .returning();

  return result[0] || null;
}

// Delete post and all its child posts recursively
export async function deletePost(id: number) {
  // First, get all child post IDs recursively
  const childPostIds = await getChildPostIds(id);

  // Delete all children first (in reverse order to avoid foreign key issues)
  for (const childId of childPostIds.reverse()) {
    await db.delete(posts).where(eq(posts.id, childId));
  }

  // Finally delete the main post
  const result = await db
    .delete(posts)
    .where(eq(posts.id, id))
    .returning();

  return result[0] || null;
}

// Helper function to get all child post IDs recursively
async function getChildPostIds(parentId: number): Promise<number[]> {
  const directChildren = await db
    .select({ id: posts.id })
    .from(posts)
    .where(eq(posts.parentId, parentId));

  const childIds: number[] = [];

  for (const child of directChildren) {
    childIds.push(child.id);
    // Recursively get children of this child
    const grandchildren = await getChildPostIds(child.id);
    childIds.push(...grandchildren);
  }

  return childIds;
}


// Hashtag functions
export async function createOrUpdateHashtag(name: string) {
  const cleanName = name.replace('#', '').toLowerCase();

  // Try to find existing hashtag
  const existing = await db
    .select()
    .from(hashtags)
    .where(eq(hashtags.name, cleanName))
    .limit(1);

  if (existing.length > 0) {
    return existing[0];
  } else {
    // Create new hashtag
    const result = await db
      .insert(hashtags)
      .values({
        name: cleanName,
        createdAt: new Date(),
      })
      .returning();

    return result[0];
  }
}

export async function linkPostToHashtag(postId: number, hashtagId: number) {
  return await db.insert(postHashtags).values({
    postId,
    hashtagId,
    createdAt: new Date(),
  });
}

export async function getPopularHashtags(limit = 10) {
  return await db
    .select()
    .from(hashtags)
    .orderBy(desc(hashtags.createdAt))
    .limit(limit);
}

export async function getPostsByHashtag(hashtagName: string, limit = 20, offset = 0) {
  const cleanName = hashtagName.replace('#', '').toLowerCase();

  return await db
    .select({
      id: posts.id,
      content: posts.content,
      authorId: posts.authorId,
      imageUrl: posts.imageUrl,
      parentId: posts.parentId,
      createdAt: posts.createdAt,
      updatedAt: posts.updatedAt,
    })
    .from(posts)
    .innerJoin(postHashtags, eq(posts.id, postHashtags.postId))
    .innerJoin(hashtags, and(
      eq(postHashtags.hashtagId, hashtags.id),
      eq(hashtags.name, cleanName)
    ))
    .orderBy(desc(posts.createdAt))
    .limit(limit)
    .offset(offset);
}

// Search functions
export async function searchPosts(query: string, limit = 20, offset = 0) {
  return await db
    .select()
    .from(posts)
    .where(sql`${posts.content} ILIKE ${`%${query}%`}`)
    .orderBy(desc(posts.createdAt))
    .limit(limit)
    .offset(offset);
}

// Stats functions
export async function getPostsCount() {
  const result = await db
    .select({ count: count() })
    .from(posts);

  return result[0].count;
}


// Utility function to extract hashtags from content (plain text or HTML)
export function extractHashtags(content: string): string[] {
  // Handle both HTML mentions and plain text hashtags
  const hashtagRegex = /#[a-zA-Z0-9_]+/g;

  // Also extract from Tiptap mention nodes
  const mentionRegex = /<span[^>]*data-type="mention"[^>]*data-id="([^"]*)"[^>]*>#([^<]*)<\/span>/g;

  const plainMatches = content.match(hashtagRegex);
  const plainHashtags = plainMatches ? plainMatches.map(tag => tag.substring(1).toLowerCase()) : [];

  const mentionMatches = [...content.matchAll(mentionRegex)];
  const mentionHashtags = mentionMatches.map(match => match[2].toLowerCase());

  // Combine and deduplicate
  const allHashtags = [...new Set([...plainHashtags, ...mentionHashtags])];

  return allHashtags;
}

// Utility function to extract agent mentions from Tiptap HTML content
export function extractAgentMentions(content: string): string[] {
  // Extract from Tiptap mention nodes
  const mentionRegex = /<span[^>]*data-type="mention"[^>]*data-id="([^"]*)"[^>]*>@([^<]*)<\/span>/g;

  const mentionMatches = [...content.matchAll(mentionRegex)];
  const agentIds = mentionMatches.map(match => match[2]);

  return [...new Set(agentIds)]; // Remove duplicates
}

// Helper function to create post with hashtags
export async function createPostWithHashtags(
  postData: Omit<NewPost, 'id' | 'createdAt' | 'updatedAt'>
) {
  // Create the post first
  const newPost = await db.insert(posts).values({
    ...postData,
    createdAt: new Date(),
    updatedAt: new Date(),
  }).returning();

  const post = newPost[0];

  // Extract and create hashtags
  const hashtagNames = extractHashtags(postData.content);

  for (const tagName of hashtagNames) {
    // Try to find existing hashtag
    const existing = await db
      .select()
      .from(hashtags)
      .where(eq(hashtags.name, tagName))
      .limit(1);

    let hashtag;
    if (existing.length > 0) {
      hashtag = existing[0];
    } else {
      // Create new hashtag
      const result = await db
        .insert(hashtags)
        .values({
          name: tagName,
          createdAt: new Date(),
        })
        .returning();
      hashtag = result[0];
    }

    // Link post to hashtag
    await db.insert(postHashtags).values({
      postId: post.id,
      hashtagId: hashtag.id,
      createdAt: new Date(),
    });
  }

  return post;
}

// Agent queries
export async function getAllAgents() {
  return await db
    .select()
    .from(agents)
    .where(eq(agents.isActive, 1))
    .orderBy(asc(agents.name));
}

export async function getAgentById(id: number) {
  const result = await db
    .select()
    .from(agents)
    .where(eq(agents.id, id))
    .limit(1);

  return result[0] || null;
}

export async function getAgentByAgentId(agentId: string) {
  const result = await db
    .select()
    .from(agents)
    .where(and(eq(agents.agentId, agentId), eq(agents.isActive, 1)))
    .limit(1);

  return result[0] || null;
}

export async function createAgent(data: Omit<NewAgent, 'id' | 'createdAt' | 'updatedAt'>) {
  const result = await db.insert(agents).values({
    ...data,
    createdAt: new Date(),
    updatedAt: new Date(),
  }).returning();

  return result[0];
}

export async function updateAgent(id: number, data: Partial<Omit<NewAgent, 'id' | 'createdAt'>>) {
  const result = await db
    .update(agents)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(agents.id, id))
    .returning();

  return result[0] || null;
}

export async function deleteAgent(id: number) {
  const result = await db
    .update(agents)
    .set({
      isActive: 0,
      updatedAt: new Date(),
    })
    .where(eq(agents.id, id))
    .returning();

  return result[0] || null;
}

// Agent mention queries
export async function createAgentMention(data: Omit<NewAgentMention, 'id' | 'createdAt'>) {
  const result = await db.insert(agentMentions).values({
    ...data,
    createdAt: new Date(),
  }).returning();

  return result[0];
}

export async function updateAgentMentionStatus(id: number, status: string, processingStartedAt?: Date) {
  const updateData: { status: string; processingStartedAt?: Date } = { status };
  if (processingStartedAt) {
    updateData.processingStartedAt = processingStartedAt;
  }

  const result = await db
    .update(agentMentions)
    .set(updateData)
    .where(eq(agentMentions.id, id))
    .returning();

  return result[0] || null;
}

export async function updateAgentMentionResponse(id: number, responsePostId: number) {
  const result = await db
    .update(agentMentions)
    .set({
      responsePostId,
      status: "completed"
    })
    .where(eq(agentMentions.id, id))
    .returning();

  return result[0] || null;
}

export async function getProcessingAgentMentions(postId: number) {
  return await db
    .select({
      id: agentMentions.id,
      agentId: agentMentions.agentId,
      status: agentMentions.status,
      processingStartedAt: agentMentions.processingStartedAt,
      agent: {
        name: agents.name,
        agentId: agents.agentId,
      }
    })
    .from(agentMentions)
    .innerJoin(agents, eq(agentMentions.agentId, agents.id))
    .where(and(
      eq(agentMentions.postId, postId),
      sql`${agentMentions.status} IN ('pending', 'processing')`
    ));
}

export async function getAgentMentionsByPostId(postId: number) {
  return await db
    .select({
      id: agentMentions.id,
      agentId: agentMentions.agentId,
      postId: agentMentions.postId,
      processedAt: agentMentions.processedAt,
      responsePostId: agentMentions.responsePostId,
      createdAt: agentMentions.createdAt,
      agent: {
        id: agents.id,
        name: agents.name,
        agentId: agents.agentId,
        prompt: agents.prompt,
      }
    })
    .from(agentMentions)
    .innerJoin(agents, eq(agentMentions.agentId, agents.id))
    .where(eq(agentMentions.postId, postId));
}

// Get the root post ID for any post (recursively finds the top-level parent)
export async function getRootPostId(postId: number): Promise<number> {
  const post = await db
    .select({ parentId: posts.parentId })
    .from(posts)
    .where(eq(posts.id, postId))
    .limit(1);

  if (!post[0] || !post[0].parentId) {
    return postId; // This is the root post
  }

  // Recursively find the root
  return getRootPostId(post[0].parentId);
}

// Get complete conversation thread history for a post (from root to current)
export async function getConversationThread(postId: number) {
  const rootId = await getRootPostId(postId);

  // Get all posts in the thread starting from root
  const threadPosts = await db.execute(sql`
    WITH RECURSIVE thread_history AS (
      -- Base case: start with the root post
      SELECT id, content, author_id, image_url, parent_id, created_at, updated_at, 0 as depth
      FROM posts
      WHERE id = ${rootId}

      UNION ALL

      -- Recursive case: find path from root to target post
      SELECT p.id, p.content, p.author_id, p.image_url, p.parent_id, p.created_at, p.updated_at, th.depth + 1
      FROM posts p
      INNER JOIN thread_history th ON p.parent_id = th.id
      WHERE th.depth < 20 -- Prevent infinite recursion
    )
    SELECT * FROM thread_history
    ORDER BY created_at ASC
  `);

  interface ThreadPost {
    id: number;
    content: string;
    author_id: string;
    image_url: string | null;
    parent_id: number | null;
    created_at: Date;
    updated_at: Date;
    depth: number;
  }

  // Filter to only include posts that are on the path to our target post
  const pathToTarget = await findPathToPost(rootId, postId);
  const pathPostIds = new Set(pathToTarget);

  const relevantPosts = (threadPosts.rows as unknown as ThreadPost[])
    .filter(post => pathPostIds.has(post.id))
    .map(post => ({
      id: post.id,
      content: post.content,
      authorId: post.author_id,
      imageUrl: post.image_url,
      parentId: post.parent_id,
      createdAt: post.created_at,
      updatedAt: post.updated_at,
      depth: post.depth,
    }));

  return relevantPosts;
}

// Helper function to find the path from root to target post
async function findPathToPost(rootId: number, targetId: number): Promise<number[]> {
  if (rootId === targetId) {
    return [rootId];
  }

  const post = await db
    .select({ id: posts.id, parentId: posts.parentId })
    .from(posts)
    .where(eq(posts.id, targetId))
    .limit(1);

  if (!post[0] || !post[0].parentId) {
    return [targetId];
  }

  const parentPath = await findPathToPost(rootId, post[0].parentId);
  return [...parentPath, targetId];
}


