// The fixed category groups for catalog entries. The build refuses any other slug; the gateway's schema
// still accepts any slug, so an older binary keeps reading a catalog that adds a group later.
export const CATEGORIES = {
  "fundraising-crm": "Fundraising and CRM",
  communications: "Communications",
  "files-docs": "Files and docs",
  "surveys-data": "Surveys and data collection",
  "open-data-research": "Open data and research",
  "search-news": "Search and news",
  maps: "Maps",
  "projects-automation": "Projects and automation",
  "developer-hosting": "Developer and hosting",
} as const;

export type Category = keyof typeof CATEGORIES;

export const isCategory = (s: string): s is Category => Object.hasOwn(CATEGORIES, s);
