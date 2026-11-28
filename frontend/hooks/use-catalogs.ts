"use client";

import { useCallback } from "react";
import { api, useApi } from "@/hooks/use-api";
import type { DepartmentView } from "@/types/department";

export interface SkillView {
  skillId: string;
  skillName: string;
}

export interface CampaignView {
  cpId: string;
  cpSource: string;
  cpMedium: string;
}

export function useCatalogs(enabled = true) {
  const departments = useApi<DepartmentView[]>(enabled ? "admin/departments" : null);
  const skills = useApi<SkillView[]>(enabled ? "admin/skills" : null);
  const campaigns = useApi<CampaignView[]>(enabled ? "admin/campaigns" : null);

  // Phòng ban
  const createDepartment = useCallback(
    async (depName: string) => {
      const created = await api<DepartmentView>("admin/departments", {
        method: "POST",
        body: JSON.stringify({ depName }),
      });
      departments.reload();
      return created;
    },
    [departments]
  );

  const updateDepartment = useCallback(
    async (id: string, depName: string) => {
      const updated = await api<DepartmentView>(`admin/departments/${id}`, {
        method: "PUT",
        body: JSON.stringify({ depName }),
      });
      departments.reload();
      return updated;
    },
    [departments]
  );

  const deleteDepartment = useCallback(
    async (id: string) => {
      await api<void>(`admin/departments/${id}`, { method: "DELETE" });
      departments.reload();
    },
    [departments]
  );

  // Kỹ năng
  const createSkill = useCallback(
    async (skillName: string) => {
      const created = await api<SkillView>("admin/skills", {
        method: "POST",
        body: JSON.stringify({ skillName }),
      });
      skills.reload();
      return created;
    },
    [skills]
  );

  const updateSkill = useCallback(
    async (id: string, skillName: string) => {
      const updated = await api<SkillView>(`admin/skills/${id}`, {
        method: "PUT",
        body: JSON.stringify({ skillName }),
      });
      skills.reload();
      return updated;
    },
    [skills]
  );

  const deleteSkill = useCallback(
    async (id: string) => {
      await api<void>(`admin/skills/${id}`, { method: "DELETE" });
      skills.reload();
    },
    [skills]
  );

  // Chiến dịch
  const createCampaign = useCallback(
    async (cpSource: string, cpMedium: string) => {
      const created = await api<CampaignView>("admin/campaigns", {
        method: "POST",
        body: JSON.stringify({ cpSource, cpMedium }),
      });
      campaigns.reload();
      return created;
    },
    [campaigns]
  );

  const updateCampaign = useCallback(
    async (id: string, cpSource: string, cpMedium: string) => {
      const updated = await api<CampaignView>(`admin/campaigns/${id}`, {
        method: "PUT",
        body: JSON.stringify({ cpSource, cpMedium }),
      });
      campaigns.reload();
      return updated;
    },
    [campaigns]
  );

  const deleteCampaign = useCallback(
    async (id: string) => {
      await api<void>(`admin/campaigns/${id}`, { method: "DELETE" });
      campaigns.reload();
    },
    [campaigns]
  );

  return {
    departments: departments.data || [],
    skills: skills.data || [],
    campaigns: campaigns.data || [],
    loading: departments.loading || skills.loading || campaigns.loading,
    createDepartment,
    updateDepartment,
    deleteDepartment,
    createSkill,
    updateSkill,
    deleteSkill,
    createCampaign,
    updateCampaign,
    deleteCampaign,
  };
}