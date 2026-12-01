import * as WG from '../modules/wordguard';

let list: WG.InstalledApp[] = [];
let names: Record<string, string> = {};

export const loadApps = async (): Promise<WG.InstalledApp[]> => {
  try {
    list = await WG.getInstalledApps();
    names = Object.fromEntries(list.map((a) => [a.pkg, a.name]));
  } catch {}
  return list;
};

export const installedApps = () => list;

export const appName = (p: string) => names[p] ?? p.split('.').slice(-2).join('.');
