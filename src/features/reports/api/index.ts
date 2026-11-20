import { createReportRepository } from './reportRepository';

export type { ReportRepository, ReportData } from './reportRepository';
export const reportRepository = createReportRepository();
