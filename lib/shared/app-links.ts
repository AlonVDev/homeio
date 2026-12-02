/**
 * Link tiles: apps on the desktop that are only a link, with no container
 * behind them (a service running on the host, a router page, ...). They are
 * saved as container customizations whose name starts with this prefix,
 * which Docker never allows in a real container name.
 */
export const LINK_APP_PREFIX = "link:";

/**
 * "{host}" in a saved link stands for the host Homeio was opened on, so one
 * link works from the LAN address and from the Tailscale name alike.
 */
export const HOST_PLACEHOLDER = "{host}";

export function resolveHost(
  url: string | null,
  host: string | null = typeof window !== "undefined" ? window.location.hostname : null,
) {
  if (!url || !host) return url;
  return url.replaceAll(HOST_PLACEHOLDER, host);
}

/** An empty value, or an http(s) URL once "{host}" is filled in. */
export function isHttpLink(value: string) {
  if (value.length === 0) return true;
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    new URL(value.replaceAll(HOST_PLACEHOLDER, "host"));
    return true;
  } catch {
    return false;
  }
}
