import { describe, expect, it } from "vitest";
import {
  buildUnmanagedAppItems,
  getAppVisualState,
  requireAppActionTarget,
} from "@/modules/apps/components/app-grid-presenters";
import { isHttpLink, resolveHost } from "@/lib/shared/app-links";
import type { UnmanagedContainer } from "@/lib/shared/contracts/docker";

function container(overrides: Partial<UnmanagedContainer>): UnmanagedContainer {
  return {
    id: "abc123",
    name: "jellyfin",
    image: "jellyfin/jellyfin:latest",
    state: "running",
    status: "Up 3 days",
    condition: { condition: "running", exitCode: null },
    composeProject: null,
    displayName: null,
    iconUrl: null,
    dashboardUrl: null,
    ...overrides,
  };
}

describe("buildUnmanagedAppItems", () => {
  it("shows the Docker name and no link until the operator sets them", () => {
    const [item] = buildUnmanagedAppItems([container({})]);

    expect(item.name).toBe("jellyfin");
    expect(item.logoUrl).toBeNull();
    expect(requireAppActionTarget(item, { requireDashboardUrl: true })).toBeNull();
  });

  it("uses the name, icon and link the operator set (#55)", () => {
    const [item] = buildUnmanagedAppItems([
      container({
        displayName: "Media",
        iconUrl: "https://example.com/jellyfin.png",
        dashboardUrl: "http://192.168.1.10:8096",
      }),
    ]);

    expect(item.name).toBe("Media");
    expect(item.logoUrl).toBe("https://example.com/jellyfin.png");
    // Logs, terminal and saving still address the real container.
    expect(item.containerName).toBe("jellyfin");
    expect(requireAppActionTarget(item, { requireDashboardUrl: true })).toEqual({
      appId: "container:abc123",
      appName: "Media",
      dashboardUrl: "http://192.168.1.10:8096",
      containerName: "jellyfin",
      unmanaged: true,
    });
  });
});

describe("link tiles", () => {
  const link = container({
    id: "link:porchlight",
    name: "link:porchlight",
    image: "",
    state: "link",
    status: "",
    displayName: null,
    iconUrl: "http://{host}/app-icons/porchlight.svg",
    dashboardUrl: "http://{host}:12027",
    kind: "link",
  });

  it("is an app with no container actions, named after its id", () => {
    const [item] = buildUnmanagedAppItems([link]);

    expect(item.name).toBe("porchlight");
    expect(item.link).toBe(true);
    expect(item.category).toBe("Links");
    expect(getAppVisualState(item).title).toBe("Link");
  });

  it("fills {host} with the host Homeio was opened on", () => {
    expect(resolveHost("http://{host}:12027", "kartz-server.example.ts.net")).toBe("http://kartz-server.example.ts.net:12027");
    expect(resolveHost(null, "x")).toBeNull();
    expect(isHttpLink("http://{host}:12027")).toBe(true);
    expect(isHttpLink("ftp://{host}")).toBe(false);
  });

  it("leaves real containers unchanged", () => {
    const [item] = buildUnmanagedAppItems([container({})]);
    expect(item.link).toBeUndefined();
    expect(item.category).toBe("Containers");
  });
});
