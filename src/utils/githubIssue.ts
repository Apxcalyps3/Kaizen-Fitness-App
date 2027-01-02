export const GITHUB_REPO_URL =
  'https://github.com/Apxcalyps3/project-kaizen-fitness';
export const GITHUB_ISSUES_URL = `${GITHUB_REPO_URL}/issues`;
export const GITHUB_ISSUES_NEW_URL = `${GITHUB_REPO_URL}/issues/new`;

export type IssueCategory = 'bug' | 'enhancement' | 'question';

export interface IssueDiagnostics {
  appVersion: string;
  platform: string;
  theme: string;
  viewport?: string;
}

export interface IssueReportInput {
  category: IssueCategory;
  title: string;
  description: string;
  steps?: string;
  includeDiagnostics?: boolean;
  diagnostics?: IssueDiagnostics;
}

const CATEGORY_PREFIX: Record<IssueCategory, string> = {
  bug: '[Bug]',
  enhancement: '[Feature]',
  question: '[Question]',
};

const MAX_BODY_LENGTH = 4000;
export const MAX_URL_BODY_LENGTH = 1500;
const TRUNCATION_NOTICE =
  '\n\n_(Truncated for URL limit — full report copied to clipboard, paste here.)_';

export function formatIssueTitle(category: IssueCategory, rawTitle: string): string {
  const trimmed = rawTitle.trim();
  if (!trimmed) return CATEGORY_PREFIX[category];
  if (trimmed.startsWith('[')) return trimmed;
  return `${CATEGORY_PREFIX[category]} ${trimmed}`;
}

export function formatIssueBody(input: IssueReportInput): string {
  const sections: string[] = [];

  sections.push(`### Description\n${input.description.trim() || '_No description provided._'}`);

  if (input.steps && input.steps.trim()) {
    sections.push(`### Steps to Reproduce\n${input.steps.trim()}`);
  }

  if (input.includeDiagnostics && input.diagnostics) {
    const lines = [
      `- **App Version:** ${input.diagnostics.appVersion}`,
      `- **Platform:** ${input.diagnostics.platform}`,
      `- **Theme:** ${input.diagnostics.theme}`,
    ];
    if (input.diagnostics.viewport) {
      lines.push(`- **Viewport:** ${input.diagnostics.viewport}`);
    }
    sections.push(`### Environment\n${lines.join('\n')}`);
  }

  const body = sections.join('\n\n');
  if (body.length > MAX_BODY_LENGTH) {
    return `${body.slice(0, MAX_BODY_LENGTH - 3)}...`;
  }
  return body;
}

export function formatUrlIssueBody(input: IssueReportInput): {
  body: string;
  truncated: boolean;
} {
  const full = formatIssueBody(input);
  if (full.length <= MAX_URL_BODY_LENGTH) {
    return { body: full, truncated: false };
  }
  const keep = Math.max(0, MAX_URL_BODY_LENGTH - TRUNCATION_NOTICE.length);
  return {
    body: `${full.slice(0, keep).trimEnd()}${TRUNCATION_NOTICE}`,
    truncated: true,
  };
}

export function buildGitHubIssueUrl(input: IssueReportInput): string {
  const { body } = formatUrlIssueBody(input);
  const params = new URLSearchParams({
    title: formatIssueTitle(input.category, input.title),
    body,
    labels: input.category,
  });
  return `${GITHUB_ISSUES_NEW_URL}?${params.toString()}`;
}

export function buildPlaintextReport(input: IssueReportInput): string {
  const title = formatIssueTitle(input.category, input.title);
  const body = formatIssueBody(input);
  return `${title}\n\n${body}`;
}
