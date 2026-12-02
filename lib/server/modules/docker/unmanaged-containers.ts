import "server-only";

import { listContainers } from "@/lib/server/modules/docker/stats";
import { listContainerCustomizations } from "@/lib/server/modules/docker/container-customizations";
import { listInstalledStacksFromDb } from "@/lib/server/modules/apps/stacks-repository";
import { logServerAction } from "@/lib/server/logging/logger";
import { homeioComponentOf } from "@/lib/server/modules/integrations/cloudflared-connectors";
import {
  parseDockerStatusLine,
  summarizeContainers,
} from "@/lib/shared/app-condition";
import type { UnmanagedContainer } from "@/lib/shared/contracts/docker";
import { LINK_APP_PREFIX } from "@/lib/shared/app-links";

const COMPOSE_PROJECT_LABEL = "com.docker.compose.project";

export type { UnmanagedContainer };

function toContainerName(names: string[] | undefined, id: string) {
  const first = names?.[0]?.trim() ?? "";
  // Docker prefixes container names with a slash.
  const stripped = first.startsWith("/") ? first.slice(1) : first;
  return stripped.length > 0 ? stripped : id.slice(0, 12);
}

/**
 * Containers running on this host that Homeio did not deploy.
 *
 * Homeio drives its own apps through `docker compose -p <stackName>`, so a
 * container whose compose project matches a known stack is ours. Everything
 * else was started by something else -- CasaOS, Portainer, a bare `docker run`
 * -- and is surfaced read-only for now. Homeio's own components, such as the
 * Cloudflare connector, are neither: they live in Settings.
 *
 * Link tiles (customizations named "link:<id>" with a dashboard link) come
 * along too: no container, just an app that opens the link.
 */
export async function listUnmanagedContainers(): Promise<UnmanagedContainer[]> {
  const [containers, stacks, customizations] = await Promise.all([
    listContainers(),
    listInstalledStacksFromDb().catch((error) => {
      logServerAction({
        level: "warn",
        layer: "service",
        action: "docker.unmanaged-containers",
        status: "error",
        message: "Could not read installed stacks; treating all containers as unmanaged",
        error,
      });
      return [];
    }),
    listContainerCustomizations(),
  ]);

  const managedProjects = new Set(stacks.map((stack) => stack.stackName));

  const fromDocker = containers
    .filter((container) => {
      if (homeioComponentOf(container)) return false;
      const project = container.Labels?.[COMPOSE_PROJECT_LABEL];
      return !project || !managedProjects.has(project);
    })
    .map((container) => {
      const name = toContainerName(container.Names, container.Id);
      const customization = customizations.get(name);
      return {
        id: container.Id,
        name,
        image: container.Image ?? "",
        state: container.State ?? "unknown",
        status: container.Status ?? "",
        condition: summarizeContainers([
          { state: container.State ?? "unknown", ...parseDockerStatusLine(container.Status ?? "") },
        ]),
        composeProject: container.Labels?.[COMPOSE_PROJECT_LABEL] ?? null,
        displayName: customization?.displayName ?? null,
        iconUrl: customization?.iconUrl ?? null,
        dashboardUrl: customization?.dashboardUrl ?? null,
      };
    });

  const links: UnmanagedContainer[] = [...customizations]
    .filter(([name, link]) => name.startsWith(LINK_APP_PREFIX) && link.dashboardUrl)
    .map(([name, link]) => ({
      id: name,
      name,
      image: "",
      state: "link",
      status: "",
      condition: { condition: "running", exitCode: null },
      composeProject: null,
      displayName: link.displayName,
      iconUrl: link.iconUrl,
      dashboardUrl: link.dashboardUrl,
      kind: "link",
    }));

  return [...fromDocker, ...links].sort((left, right) => left.name.localeCompare(right.name));
}
