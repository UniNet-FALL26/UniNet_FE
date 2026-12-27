import { useEffect, useState } from 'react';
import { gitInsightsService } from '@/services/git-insights.service';
import type { GitInsights, GitInsightsFilter } from '@/types/git-insights';
import { insightErrorMessage } from '@/utils/git-insights';
import { useAuthStore } from '@/store/auth.store';

export function useGitInsights(projectId: string, filter: GitInsightsFilter, generation: number) {
  const { account, isAuthenticated } = useAuthStore();
  const owner = isAuthenticated ? account?.id ?? '' : '';
  const [result, setResult] = useState<{ generation: number; owner: string; projectId: string; requestKey: string; data?: GitInsights; error?: string; loading: boolean }>({ generation: -1, owner: '', projectId: '', requestKey: '', loading: true });
  const requestKey = JSON.stringify(filter);
  useEffect(() => {
    const controller = new AbortController();
    if (!owner) return () => controller.abort();
    void gitInsightsService.get(projectId, JSON.parse(requestKey), controller.signal).then(data => {
      if (!controller.signal.aborted) setResult(data.projectId === projectId
        ? { generation, owner, projectId, requestKey, data, loading: false }
        : { generation, owner, projectId, requestKey, error: 'Phản hồi không thuộc dự án hiện tại.', loading: false });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ generation, owner, projectId, requestKey, error: insightErrorMessage(error), loading: false });
    });
    return () => controller.abort();
  }, [owner, projectId, requestKey, generation]);
  return result.generation === generation && result.owner === owner && result.projectId === projectId && result.requestKey === requestKey ? result : { loading: !!owner };
}
