"use client";

import { useQuery } from "@tanstack/react-query";

interface UserInfo {
  id: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  imageUrl?: string;
  emailAddresses?: Array<{ emailAddress: string }>;
  isAgent?: boolean;
}

export function useUserInfo(userId: string | null) {
  return useQuery({
    queryKey: ["user-info", userId],
    queryFn: async () => {
      if (!userId) return null;

      // For agent responses, directly use the /api/users/{id} endpoint
      // which now properly handles agent_ prefixed IDs

      const response = await fetch(`/api/users/${userId}`);
      if (!response.ok) {
        throw new Error("Failed to fetch user info");
      }
      const userData = await response.json();
      return userData as UserInfo;
    },
    enabled: !!userId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}