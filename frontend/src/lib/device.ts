export interface DeviceMetadata {
  device_fingerprint: string;
  device_name: string;
  browser: string;
  os: string;
}

const DEVICE_STORAGE_KEY = "novaerp_device_id_v2";

function detectBrowser(ua: string): string {
  if (ua.includes("Edg/")) return "Microsoft Edge";
  if (ua.includes("Chrome/") && !ua.includes("Edg/")) return "Google Chrome";
  if (ua.includes("Firefox/")) return "Mozilla Firefox";
  if (ua.includes("Safari/") && !ua.includes("Chrome/")) return "Apple Safari";
  return "Web Browser";
}

function detectOS(ua: string): string {
  if (ua.includes("Windows NT 10.0")) return "Windows 10/11";
  if (ua.includes("Windows")) return "Windows";
  if (ua.includes("Mac OS X")) return "macOS";
  if (ua.includes("Android")) return "Android";
  if (ua.includes("iPhone") || ua.includes("iPad")) return "iOS";
  if (ua.includes("Linux")) return "Linux";
  return "Desktop OS";
}

function fnv1aHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function generateDeviceSeed(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function getDeviceMetadata(): DeviceMetadata {
  if (typeof window === "undefined") {
    return {
      device_fingerprint: "ssr_placeholder",
      device_name: "Server",
      browser: "SSR",
      os: "Server",
    };
  }

  let seed = localStorage.getItem(DEVICE_STORAGE_KEY);
  if (!seed) {
    seed = generateDeviceSeed();
    localStorage.setItem(DEVICE_STORAGE_KEY, seed);
  }

  const ua = navigator.userAgent || "";
  const browser = detectBrowser(ua);
  const os = detectOS(ua);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const envSignature = fnv1aHash(
    `${browser}|${os}|${navigator.language}|${tz}|${window.screen.width}x${window.screen.height}`
  );

  return {
    device_fingerprint: `nv_${envSignature}_${seed}`,
    device_name: `${browser} on ${os}`,
    browser,
    os,
  };
}
