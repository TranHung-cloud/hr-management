export interface CandidateView {
  candId: string;
  candName: string;
  candEmail: string;
  candDob: string | null;
  candMajor: string | null;
  dtName: string | null;
  appCount: number;
}

export interface CandidateDetail {
  appName: string;
  appEmail: string;
  appPhone: string | null;
  appIsMale: boolean | null;
  appDob: string | null;
  appDegreeType: string | null;
  appSkills: string[];
  candCvPath: string | null;
  jobApplyList: { jobTitle: string; applyDate: string | null }[];
}

export interface CandidatePageResponse {
  content: CandidateView[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}
