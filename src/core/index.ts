// Shared configuration, collection, result contracts, and SVG renderers.
export const PROJECT_NAME = 'Gitography';
export { CONFIG_SCHEMA, THEMES, SUPPORTED_LANGUAGES, ConfigurationError, normalizeConfiguration, configurationFromActionInputs } from './config.ts';
export type { NormalizedConfig } from './config.ts';
export { collectionAccessPolicy, personalInputOptions, GitHubCredential, AccessPolicyError } from './access.ts';
export type { AccessPolicy, AccessContext, CredentialEvidence } from './access.ts';
export { COLLECTION_ISSUES, createActivityPeriod, unavailableMetric, measuredMetric, countValue, languageBytesValue, calendarValue, createDataSnapshot } from './results.ts';
export type { CollectionIssueCode, MetricSource, MetricProvenance, MetricResult, ActivityPeriod, LanguageBytes, CalendarValue, CollectedMetrics, DataSnapshot } from './results.ts';
export { renderOverview, escapeSvg } from './render.ts';

export { aggregateLanguages, languageShares } from './languages.ts';
export type { LanguageShare } from './languages.ts';
export { renderLanguages } from './render-languages.ts';

export { renderCalendar } from './render-calendar.ts';
export { renderStreaks } from './render-streaks.ts';
export { activityStats } from './activity-stats.ts';
export type { ActivityStats } from './activity-stats.ts';
export type { ActivityHistory } from './results.ts';
export { renderCard, cardSections } from './render-card.ts';
