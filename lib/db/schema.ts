import { pgTable, serial, text, timestamp, varchar, integer, index } from "drizzle-orm/pg-core";

// Posts table - main content (tweets)
export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
  content: text("content").notNull(),
  authorId: varchar("author_id", { length: 256 }).notNull(), // Clerk user ID
  imageUrl: varchar("image_url", { length: 500 }),
  parentId: integer("parent_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  createdAtIdx: index("idx_posts_created_at").on(table.createdAt.desc()),
  authorIdIdx: index("idx_posts_author_id").on(table.authorId),
}));

// Hashtags table
export const hashtags = pgTable("hashtags", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Post hashtags junction table
export const postHashtags = pgTable("post_hashtags", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull(),
  hashtagId: integer("hashtag_id").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Attachments table
export const attachments = pgTable("attachments", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull(),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  fileUrl: varchar("file_url", { length: 500 }).notNull(),
  fileType: varchar("file_type", { length: 50 }).notNull(),
  fileSize: integer("file_size").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Agents table
export const agents = pgTable("agents", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  agentId: varchar("agent_id", { length: 50 }).notNull().unique(),
  prompt: text("prompt").notNull(),
  createdBy: varchar("created_by", { length: 256 }).notNull(), // Clerk user ID
  isActive: integer("is_active").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  agentIdIdx: index("idx_agents_agent_id").on(table.agentId),
  createdByIdx: index("idx_agents_created_by").on(table.createdBy),
}));

// Agent mentions table
export const agentMentions = pgTable("agent_mentions", {
  id: serial("id").primaryKey(),
  agentId: integer("agent_id").notNull(),
  postId: integer("post_id").notNull(),
  processedAt: timestamp("processed_at").defaultNow().notNull(),
  responsePostId: integer("response_post_id"),
  status: varchar("status", { length: 20 }).default("pending").notNull(), // 'pending' | 'processing' | 'completed' | 'error'
  processingStartedAt: timestamp("processing_started_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  agentIdIdx: index("idx_agent_mentions_agent_id").on(table.agentId),
  postIdIdx: index("idx_agent_mentions_post_id").on(table.postId),
  statusIdx: index("idx_agent_mentions_status").on(table.status),
}));

// Type exports for TypeScript
export type Post = typeof posts.$inferSelect & {
  depth?: number;
  isAgentResponse?: boolean;
  agentName?: string;
  agentDisplayId?: string;
  replyingTo?: {
    id: number;
    content: string;
  };
};
export type NewPost = typeof posts.$inferInsert;
export type Hashtag = typeof hashtags.$inferSelect;
export type NewHashtag = typeof hashtags.$inferInsert;
export type PostHashtag = typeof postHashtags.$inferSelect;
export type NewPostHashtag = typeof postHashtags.$inferInsert;
export type Attachment = typeof attachments.$inferSelect;
export type NewAttachment = typeof attachments.$inferInsert;
export type Agent = typeof agents.$inferSelect;
export type NewAgent = typeof agents.$inferInsert;
export type AgentMention = typeof agentMentions.$inferSelect;
export type NewAgentMention = typeof agentMentions.$inferInsert;