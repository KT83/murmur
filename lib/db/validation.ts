import { z } from "zod";

// Post validation schemas
export const createPostSchema = z.object({
  content: z
    .string()
    .min(1, "Content cannot be empty")
    .max(280, "Content cannot exceed 280 characters"),
  imageUrl: z
    .string()
    .url("Invalid image URL")
    .optional()
    .nullable(),
  parentId: z
    .number()
    .positive("Parent ID must be positive")
    .optional()
    .nullable(),
  isRetweet: z
    .boolean()
    .default(false),
  originalPostId: z
    .number()
    .positive("Original post ID must be positive")
    .optional()
    .nullable(),
});

export const updatePostSchema = createPostSchema.partial();

export const postIdSchema = z.object({
  id: z.number().positive("Post ID must be positive"),
});

// Timeline query schemas
export const timelineQuerySchema = z.object({
  limit: z
    .number()
    .min(1, "Limit must be at least 1")
    .max(100, "Limit cannot exceed 100")
    .default(20),
  offset: z
    .number()
    .min(0, "Offset must be non-negative")
    .default(0),
});

// Hashtag validation schemas
export const hashtagSchema = z.object({
  name: z
    .string()
    .min(1, "Hashtag name cannot be empty")
    .max(100, "Hashtag name cannot exceed 100 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Hashtag can only contain letters, numbers, and underscores"),
});

export const hashtagQuerySchema = z.object({
  hashtag: z
    .string()
    .min(1, "Hashtag cannot be empty")
    .transform((val) => val.replace('#', '')),
  limit: z
    .number()
    .min(1, "Limit must be at least 1")
    .max(100, "Limit cannot exceed 100")
    .default(20),
  offset: z
    .number()
    .min(0, "Offset must be non-negative")
    .default(0),
});

// Search validation schemas
export const searchQuerySchema = z.object({
  query: z
    .string()
    .min(1, "Search query cannot be empty")
    .max(100, "Search query cannot exceed 100 characters"),
  limit: z
    .number()
    .min(1, "Limit must be at least 1")
    .max(100, "Limit cannot exceed 100")
    .default(20),
  offset: z
    .number()
    .min(0, "Offset must be non-negative")
    .default(0),
});

// File attachment validation schemas
export const attachmentSchema = z.object({
  fileName: z
    .string()
    .min(1, "File name cannot be empty")
    .max(255, "File name cannot exceed 255 characters"),
  fileUrl: z
    .string()
    .url("Invalid file URL")
    .max(500, "File URL cannot exceed 500 characters"),
  fileType: z
    .string()
    .regex(/^(image|video|audio)\/[a-zA-Z0-9-+.]+$/, "Invalid file type format"),
  fileSize: z
    .number()
    .positive("File size must be positive")
    .max(50 * 1024 * 1024, "File size cannot exceed 50MB"), // 50MB limit
});

// API response schemas
export const apiResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  data: z.any().optional(),
});

export const paginatedResponseSchema = z.object({
  data: z.array(z.any()),
  pagination: z.object({
    total: z.number(),
    limit: z.number(),
    offset: z.number(),
    hasMore: z.boolean(),
  }),
});

// Type exports for TypeScript
export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
export type PostIdInput = z.infer<typeof postIdSchema>;
export type TimelineQuery = z.infer<typeof timelineQuerySchema>;
export type HashtagInput = z.infer<typeof hashtagSchema>;
export type HashtagQuery = z.infer<typeof hashtagQuerySchema>;
export type SearchQuery = z.infer<typeof searchQuerySchema>;
export type AttachmentInput = z.infer<typeof attachmentSchema>;
export type ApiResponse = z.infer<typeof apiResponseSchema>;
export type PaginatedResponse = z.infer<typeof paginatedResponseSchema>;

// Validation helper functions
export function validateCreatePost(data: unknown) {
  return createPostSchema.safeParse(data);
}

export function validateUpdatePost(data: unknown) {
  return updatePostSchema.safeParse(data);
}

export function validatePostId(data: unknown) {
  return postIdSchema.safeParse(data);
}

export function validateTimelineQuery(data: unknown) {
  return timelineQuerySchema.safeParse(data);
}

export function validateHashtag(data: unknown) {
  return hashtagSchema.safeParse(data);
}

export function validateHashtagQuery(data: unknown) {
  return hashtagQuerySchema.safeParse(data);
}

export function validateSearchQuery(data: unknown) {
  return searchQuerySchema.safeParse(data);
}

export function validateAttachment(data: unknown) {
  return attachmentSchema.safeParse(data);
}