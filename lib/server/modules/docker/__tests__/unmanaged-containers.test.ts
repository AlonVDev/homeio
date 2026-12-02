import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/server/modules/docker/stats", () => ({
  listContainers: vi.fn(async () => [
    { Id: "abc123def456", Names: ["/radarr"], Image: "radarr", State: "running", Status: "Up 2 days", Labels: {} },
  ]),
}));
vi.mock("@/lib/server/modules/docker/container-customizations", () => ({
  listContainerCustomizations: vi.fn(async () => new Map([
    ["radarr", { displayName: "Movies", iconUrl: null, dashboardUrl: null }],
    ["link:porchlight", { displayName: "Porchlight", iconUrl: null, dashboardUrl: "http://{host}:12027" }],
    ["link:nolink", { displayName: "No link yet", iconUrl: null, dashboardUrl: null }],
    ["gone", { displayName: "Removed container", iconUrl: null, dashboardUrl: "http://x" }],
  ])),
}));
vi.mock("@/lib/server/modules/apps/stacks-repository", () => ({ listInstalledStacksFromDb: vi.fn(async () => []) }));
vi.mock("@/lib/server/modules/integrations/cloudflared-connectors", () => ({ homeioComponentOf: () => null }));
vi.mock("@/lib/server/logging/logger", () => ({ logServerAction: vi.fn() }));

import { listUnmanagedContainers } from "@/lib/server/modules/docker/unmanaged-containers";

describe("listUnmanagedContainers", () => {
  it("adds link tiles that have a link, and nothing for other leftover customizations", async () => {
    const list = await listUnmanagedContainers();

    expect(list.map((c) => c.name)).toEqual(["link:porchlight", "radarr"]);
    expect(list[0]).toMatchObject({ kind: "link", displayName: "Porchlight", dashboardUrl: "http://{host}:12027", state: "link" });
    expect(list[1]).toMatchObject({ displayName: "Movies" });
    expect(list[1].kind).toBeUndefined();
  });
});
