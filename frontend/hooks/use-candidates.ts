"use client";

import { useMemo } from "react";
import { useApi } from "@/hooks/use-api";
import type { CandidatePageResponse } from "@/types/candidate";

export function useCandidates(filters: { keyword: string; dtId: string; page: number; size: number }) {
  const path = useMemo(() => {
    const params = new URLSearchParams({ page: String(filters.page), size: String(filters.size) });
    if (filters.keyword.trim()) params.set("keyword", filters.keyword.trim());
    if (filters.dtId) params.set("dtId", filters.dtId);
    return `admin/candidates?${params.toString()}`;
  }, [filters.keyword, filters.dtId, filters.page, filters.size]);
  return useApi<CandidatePageResponse>(path);
}
