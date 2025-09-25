import Image from "next/image";
import Link from "next/link";
import { Response } from "@/components/ai-elements/response";
import { Post } from "@/lib/db/schema";
import { processContentForMarkdown, processContentWithHashtags } from "@/lib/user-utils";

interface PostContentProps {
  post: Post;
}

export function PostContent({ post }: PostContentProps) {
  const contentParts = processContentWithHashtags(post.content);

  return (
    <>
      <div className="mb-3 text-sm">
        <div>
          {contentParts.map((part, index) => {
            if (part.type === 'hashtag' && part.url) {
              return (
                <Link
                  key={index}
                  href={part.url}
                  className="text-blue-500 hover:underline font-medium"
                >
                  {part.content}
                </Link>
              );
            }

            // Process @mentions in text content
            const processedContent = processContentForMarkdown(part.content);
            return (
              <Response key={index}>{processedContent}</Response>
            );
          })}
        </div>
      </div>

      {post.imageUrl && (
        <div className="mb-3 relative">
          <Image
            src={post.imageUrl}
            alt="Post image"
            width={500}
            height={300}
            className="rounded-lg w-full h-auto object-cover"
          />
        </div>
      )}
    </>
  );
}