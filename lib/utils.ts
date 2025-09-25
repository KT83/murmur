import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { Post } from "./db/schema"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function calculateReplyDepth(post: Post, allPosts: Post[]): number {
  let depth = 0;
  let currentPost = post;

  while (currentPost.parentId !== null) {
    depth++;
    const parentPost = allPosts.find(p => p.id === currentPost.parentId);
    if (!parentPost) break;
    currentPost = parentPost;
  }

  return depth;
}

export function getReplyIndentClass(depth: number, maxDepth: number = 5): string {
  const clampedDepth = Math.min(depth, maxDepth);

  switch (clampedDepth) {
    case 0:
      return "";
    case 1:
      return "pl-6 md:pl-8";
    case 2:
      return "pl-10 md:pl-16";
    case 3:
      return "pl-14 md:pl-24";
    case 4:
      return "pl-18 md:pl-32";
    case 5:
    default:
      return "pl-20 md:pl-40";
  }
}
