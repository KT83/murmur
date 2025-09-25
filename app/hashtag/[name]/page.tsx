import { Timeline } from '@/components/timeline';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Hash } from 'lucide-react';
import Link from 'next/link';

interface HashtagPageProps {
  params: { name: string };
}

export default function HashtagPage({ params }: HashtagPageProps) {
  const hashtagName = decodeURIComponent(params.name);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
        </Link>
        <div className="flex items-center gap-2">
          <Hash className="h-5 w-5 text-blue-500" />
          <h1 className="text-xl font-semibold">{hashtagName}</h1>
        </div>
      </div>

      <Timeline
        endpoint={`/api/hashtags/${encodeURIComponent(hashtagName)}`}
        queryKey={['hashtag', hashtagName]}
      />
    </div>
  );
}