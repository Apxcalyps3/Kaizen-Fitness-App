import { describe, expect, it } from 'vitest';
import {
  GITHUB_ISSUES_NEW_URL,
  GITHUB_ISSUES_URL,
  MAX_URL_BODY_LENGTH,
  buildGitHubIssueUrl,
  buildPlaintextReport,
  formatIssueBody,
  formatIssueTitle,
  formatUrlIssueBody,
} from './githubIssue';

describe('githubIssue utils', () => {
  it('targets the project-kaizen-fitness GitHub repository', () => {
    expect(GITHUB_ISSUES_URL).toBe(
      'https://github.com/Apxcalyps3/project-kaizen-fitness/issues'
    );
    expect(GITHUB_ISSUES_NEW_URL).toBe(
      'https://github.com/Apxcalyps3/project-kaizen-fitness/issues/new'
    );
  });

  it('prefixes titles by category without double-prefixing bracketed titles', () => {
    expect(formatIssueTitle('bug', 'Timer freezes')).toBe('[Bug] Timer freezes');
    expect(formatIssueTitle('enhancement', 'Add CSV export')).toBe(
      '[Feature] Add CSV export'
    );
    expect(formatIssueTitle('question', 'How does backup work?')).toBe(
      '[Question] How does backup work?'
    );
    expect(formatIssueTitle('bug', '[UI] Button clipped')).toBe(
      '[UI] Button clipped'
    );
  });

  it('includes steps and environment diagnostics when requested', () => {
    const body = formatIssueBody({
      category: 'bug',
      title: 'Rest timer issue',
      description: 'Rest timer stopped after minimizing.',
      steps: '1. Start workout\n2. Check set',
      includeDiagnostics: true,
      diagnostics: {
        appVersion: 'v1.5.0',
        platform: 'android',
        theme: 'Dark',
        viewport: '390×844',
      },
    });

    expect(body).toContain('### Description');
    expect(body).toContain('Rest timer stopped after minimizing.');
    expect(body).toContain('### Steps to Reproduce');
    expect(body).toContain('1. Start workout');
    expect(body).toContain('### Environment');
    expect(body).toContain('v1.5.0');
    expect(body).toContain('android');
    expect(body).toContain('Dark');
    expect(body).toContain('390×844');
  });

  it('omits diagnostics when includeDiagnostics is false', () => {
    const body = formatIssueBody({
      category: 'enhancement',
      title: 'CSV export',
      description: 'Would love CSV export.',
      includeDiagnostics: false,
      diagnostics: {
        appVersion: 'v1.5.0',
        platform: 'web',
        theme: 'Light',
      },
    });

    expect(body).not.toContain('### Environment');
    expect(body).not.toContain('### Steps to Reproduce');
  });

  it('builds a properly encoded GitHub new-issue URL with labels', () => {
    const url = buildGitHubIssueUrl({
      category: 'enhancement',
      title: 'Export CSV',
      description: 'Export workout history as CSV.',
      includeDiagnostics: true,
      diagnostics: {
        appVersion: 'v1.5.0',
        platform: 'web',
        theme: 'Dark',
      },
    });

    expect(url.startsWith(`${GITHUB_ISSUES_NEW_URL}?`)).toBe(true);
    const parsed = new URL(url);
    expect(parsed.searchParams.get('title')).toBe('[Feature] Export CSV');
    expect(parsed.searchParams.get('labels')).toBe('enhancement');
    expect(parsed.searchParams.get('body')).toContain('Export workout history as CSV.');
  });

  it('formats a plaintext report for clipboard copy fallback', () => {
    const text = buildPlaintextReport({
      category: 'bug',
      title: 'Map zoom glitch',
      description: 'Pin flickers on pan.',
    });
    expect(text).toContain('[Bug] Map zoom glitch');
    expect(text).toContain('Pin flickers on pan.');
  });

  it('caps URL body to <= 1500 chars while preserving full plaintext report', () => {
    const longDesc = 'A'.repeat(2600);
    const input = {
      category: 'bug' as const,
      title: 'Long report test',
      description: longDesc,
    };

    const urlBody = formatUrlIssueBody(input);
    expect(urlBody.truncated).toBe(true);
    expect(urlBody.body.length).toBeLessThanOrEqual(MAX_URL_BODY_LENGTH);
    expect(urlBody.body).toContain('copied to clipboard');

    const url = new URL(buildGitHubIssueUrl(input));
    expect((url.searchParams.get('body') ?? '').length).toBeLessThanOrEqual(
      MAX_URL_BODY_LENGTH
    );

    const plaintext = buildPlaintextReport(input);
    expect(plaintext.length).toBeGreaterThan(2600);
  });
});
