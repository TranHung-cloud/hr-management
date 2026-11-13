"use client";

import { useApi } from "@/hooks/use-api";

export interface DegreeTypeView {
  dtId: string;
  dtName: string;
}

export function useDegreeType() {
  return useApi<DegreeTypeView[]>("degree-types");
}
