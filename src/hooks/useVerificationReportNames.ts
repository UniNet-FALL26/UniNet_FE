import { useEffect, useState } from 'react';
import { publicProfileService } from '@/services/public-profile.service';
import type { VerificationDetail, VerificationReport } from '@/types/project-verification';
import { reportIdentity } from '@/utils/verification-report-names';

type Identity = Pick<VerificationReport, 'assignmentId' | 'submittedByUserId'>;

// Cache only within the authorized page/viewer; no public profile lookup for outsiders.
export function useVerificationReportNames(reports: Identity[], assignments: VerificationDetail['assignments'], accessKey: string | null) {
  const [cache, setCache] = useState<{ key: string; names: Record<string, string> } | null>(null);
  const names = accessKey && cache?.key === accessKey ? cache.names : {};
  const missing = accessKey ? [...new Set(reports.map(report => reportIdentity(report, assignments))
    .filter(item => !item.name && item.profileId && !Object.prototype.hasOwnProperty.call(names, item.profileId))
    .map(item => item.profileId))].sort().join(',') : '';
  useEffect(() => {
    if (!accessKey || !missing) return;
    const controller = new AbortController();
    const ids = missing.split(',');
    void Promise.all(ids.map(async id => {
      try {
        const profile = await publicProfileService.getById(id, controller.signal);
        return [id, profile.id?.toLowerCase() === id.toLowerCase() ? profile.fullName?.trim() || '' : ''] as const;
      } catch { return [id, ''] as const; }
    })).then(entries => {
      if (!controller.signal.aborted) setCache(previous => ({
        key: accessKey, names: { ...(previous?.key === accessKey ? previous.names : {}), ...Object.fromEntries(entries) },
      }));
    });
    return () => controller.abort();
  }, [accessKey, missing]);
  return names;
}
