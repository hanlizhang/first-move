import { flowResources } from "./flow.ts";
import { overviewResources } from "./overview.ts";
import { componentsResources } from "./components.ts";
import { domainResources } from "./domain.ts";
import { commonResources } from "./common.ts";

export const zhHans = {
  ...flowResources["zh-Hans"],
  ...overviewResources["zh-Hans"],
  ...componentsResources["zh-Hans"],
  ...domainResources["zh-Hans"],
  ...commonResources["zh-Hans"],
} as const;
