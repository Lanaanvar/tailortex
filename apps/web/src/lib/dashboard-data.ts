
export type Resume = {
  id: string;
  name: string;
  updatedAt: string;
  fileType: "tex" | "zip";
  version: number;
};

export type TailoringSession = {
  id: string;
  jobTitle: string;
  company: string;
  resumeName: string;
  updatedAt: string;
  status: "draft" | "completed";
};

export type DashboardData = {
  resumes: Resume[];
  sessions: TailoringSession[];
};

export const dashboardData: DashboardData = {
  resumes: [],
  sessions: [],
};
