import { describe, expect, it } from "vitest";
import { appOrderKey, moveAppInOrder, sortAppsByOrder } from "@/modules/apps/components/app-grid-presenters";
import { sanitizeAppearanceSettings } from "@/lib/desktop/appearance";

const apps = ["a", "b", "c", "d"].map((id) => ({ id }));
const ids = (list: { id: string }[]) => list.map((app) => app.id);

describe("app order", () => {
  it("puts saved ids first and keeps unknown apps in original order", () => {
    expect(ids(sortAppsByOrder(apps, ["c", "gone", "a"]))).toEqual(["c", "a", "b", "d"]);
    expect(sortAppsByOrder(apps, [])).toBe(apps);
  });

  it("keys unmanaged containers by name so a recreate keeps their place", () => {
    const plex = { id: "container:abc123", containerName: "plex" };
    expect(appOrderKey(plex)).toBe("container-name:plex");
    expect(appOrderKey({ id: "radarr", containerName: "radarr" })).toBe("radarr");
    const recreated = { id: "container:def456", containerName: "plex" };
    expect(ids(sortAppsByOrder([{ id: "a" }, recreated], ["container-name:plex", "a"]))).toEqual(["container:def456", "a"]);
  });

  it("moves an app onto another app's slot", () => {
    expect(moveAppInOrder(["a", "b", "c", "d"], "a", "c")).toEqual(["b", "c", "a", "d"]);
    expect(moveAppInOrder(["a", "b", "c", "d"], "d", "b")).toEqual(["a", "d", "b", "c"]);
    expect(moveAppInOrder(["a", "b"], "x", "b")).toEqual(["a", "b"]);
  });

  it("sanitizes the saved order", () => {
    expect(sanitizeAppearanceSettings({ appOrder: ["a", 3, "", "a", "b"] } as never).appOrder).toEqual(["a", "b"]);
    expect(sanitizeAppearanceSettings({}).appOrder).toEqual([]);
  });
});
