"use client";

import { PostForm } from "@/components/post-form";
import { Timeline } from "@/components/timeline";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function Home() {
  const searchParams = useSearchParams();
  const [initialContent, setInitialContent] = useState("");

  useEffect(() => {
    const mentionParam = searchParams.get("mention");
    if (mentionParam) {
      setInitialContent(`@${mentionParam} `);
      // Clean up URL without page reload
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete("mention");
      window.history.replaceState({}, "", newUrl.toString());
    }
  }, [searchParams]);

  return (
    <div className="space-y-0">
      <PostForm initialContent={initialContent} />
      <Timeline endpoint="/api/posts" queryKey={["posts"]} />
    </div>
  );
}
