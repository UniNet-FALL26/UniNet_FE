import { PortfolioSnapshotContext } from './PortfolioSnapshotContext';
import { DeveloperModernTemplate } from './templates/developer-modern/DeveloperModernTemplate';
import { DeveloperShowcaseTemplate } from './templates/developer-showcase/DeveloperShowcaseTemplate';
import { DeveloperLandscapeTemplate, type DeveloperLandscapeTemplateProps } from './templates/developer-landscape/DeveloperLandscapeTemplate';

export function ProfileTemplateRenderer({ templateId, historicalSnapshot = false, ...props }: DeveloperLandscapeTemplateProps & { templateId: string; historicalSnapshot?: boolean }) {
  const template = templateId === 'developer-landscape' ? <DeveloperLandscapeTemplate {...props} /> : templateId === 'developer-showcase' ? <DeveloperShowcaseTemplate {...props} /> : <DeveloperModernTemplate {...props} />;
  return <PortfolioSnapshotContext.Provider value={historicalSnapshot}>{template}</PortfolioSnapshotContext.Provider>;
}
