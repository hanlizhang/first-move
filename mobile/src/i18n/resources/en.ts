import { flowResources } from "./flow.ts";
import { overviewResources } from "./overview.ts";
import { componentsResources } from "./components.ts";
import { domainResources } from "./domain.ts";
import { commonResources } from "./common.ts";

export const en = {
  ...flowResources["en"],
  ...overviewResources["en"],
  ...componentsResources["en"],
  ...domainResources["en"],
  ...commonResources["en"],
} as const;
