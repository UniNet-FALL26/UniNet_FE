import { API_URL } from '@/constants/config';
import { apiRequest } from '@/services/api';
import type { GitInsights, GitInsightsFilter } from '@/types/git-insights';
import { insightQuery } from '@/utils/git-insights';

export const gitInsightsService = {
  get(projectId: string, filter: GitInsightsFilter, signal?: AbortSignal) {
    const prefix = API_URL.endsWith('/api') ? '' : '/api';
    return apiRequest<GitInsights>(`${prefix}/projects/${encodeURIComponent(projectId)}/git/insights?${insightQuery(filter)}`,
      { method: 'GET', signal, cache: 'no-store', feedback: false });
  },
};
