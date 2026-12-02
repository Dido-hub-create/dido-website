export interface Resource {
  label: string;
  href: string;
}

export interface Instruction {
  id: string;
  title: string;
  summary: string;
  keywords: string;
  start: Resource;
  prepare: string;
  steps: string[];
  save: string;
  verify: string;
  mistakes: string;
  undo?: string;
  copy?: { label: string; value: string }[];
  related?: Resource[];
}

export interface Section {
  id: string;
  title: string;
  description: string;
  instructions: Instruction[];
}

export const cms = { label: "Pages CMS", href: "https://app.pagescms.org/" };
export const repository = { label: "GitHub · dido-website", href: "https://github.com/Dido-hub-create/dido-website" };
export const actions = { label: "GitHub Actions", href: repository.href + "/actions" };
export const cloudflare = { label: "Cloudflare Dashboard", href: "https://dash.cloudflare.com/" };
export const site = { label: "Публичният DIDO", href: "https://dido-website.pages.dev/" };

export function topic(id: string, label: string): Resource {
  return { href: "#" + id, label };
}
