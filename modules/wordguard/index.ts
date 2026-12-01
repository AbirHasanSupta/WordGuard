import { requireNativeModule } from 'expo';

const M = requireNativeModule('WordGuard');

export type Mode = 'alert' | 'restrict' | 'both';
export type ReplaceAction = 'delete' | 'mask';
export type Rule = {
  id?: number;
  word: string;
  mode: Mode;
  misspell: boolean;
  variants: string[];
  apps: string[];
  enabled: boolean;
};
export type Hit = { word: string; pkg: string; action: Mode; ok: boolean; ts: number };
export type Settings = {
  monitoring: boolean;
  vibrate: boolean;
  notify: boolean;
  cutFallback: boolean;
  variations: boolean;
  keepAlive: boolean;
  pausedUntil: number;
  delayMs: number;
  replaceAction: ReplaceAction;
  replaceText: string;
  logHistory: boolean;
  historyRetentionDays: number;
  lockEnabled: boolean;
  lockBiometric: boolean;
  hasPin: boolean;
};
export type AppConfig = { off: string[]; on: string[]; alertOnly: string[]; defaultOn: boolean };
export type InstalledApp = { pkg: string; name: string; system: boolean };
export type Count = { k: string; n: number };
export type TestMatch = { word: string; mode: Mode };
export type TestPreview = { matches: TestMatch[]; cleaned: string };
export type Stats = {
  today: number;
  week: number;
  total: number;
  failed: number;
  daily: { ts: number; count: number }[];
  words: Count[];
  apps: Count[];
};

export const isEnabled = (): boolean => M.isEnabled();
export const isServiceConnected = (): boolean => M.isServiceConnected();
export const areNotificationsEnabled = (): boolean => M.areNotificationsEnabled();
export const isBatteryUnrestricted = (): boolean => M.isBatteryUnrestricted();
export const ensureBackgroundService = (): void => M.ensureBackgroundService();
export const openAccessibility = (): void => M.openAccessibility();
export const openAppInfo = (): void => M.openAppInfo();
export const openBattery = (): void => M.openBattery();
export const getInstalledApps = async (): Promise<InstalledApp[]> => JSON.parse(await M.getInstalledApps());
export const setAllApps = (v: boolean): void => M.setAllApps(v);
export const isAppOn = (c: AppConfig, pkg: string): boolean =>
  c.off.includes(pkg) ? false : c.on.includes(pkg) ? true : c.defaultOn;
export const getApps = (): AppConfig => JSON.parse(M.getApps());
export const setAppEnabled = (pkg: string, v: boolean): void => M.setAppEnabled(pkg, v);
export const setAlertOnly = (pkg: string, v: boolean): void => M.setAlertOnly(pkg, v);
export const pause = (minutes: number): void => M.pause(minutes);
export const testText = (t: string): string[] => JSON.parse(M.testText(t));
export const testTextDetailed = (t: string): TestMatch[] => JSON.parse(M.testTextDetailed(t));
export const testPreview = (t: string): TestPreview => JSON.parse(M.testPreview(t));
export const getSettings = (): Settings => JSON.parse(M.getSettings());
export type BoolSetting =
  | 'monitoring'
  | 'vibrate'
  | 'notify'
  | 'cutFallback'
  | 'variations'
  | 'keepAlive'
  | 'logHistory'
  | 'lockEnabled'
  | 'lockBiometric';
export const setSetting = (k: BoolSetting, v: boolean): void => M.setSetting(k, v);
export const setStringSetting = (k: 'replaceAction' | 'replaceText', v: string): void => M.setStringSetting(k, v);
export const setIntSetting = (k: 'delayMs' | 'historyRetentionDays', v: number): void => M.setIntSetting(k, v);
export const setDelayMs = (ms: number): void => M.setDelayMs(ms);
export const setPin = (pin: string): void => M.setPin(pin);
export const verifyPin = (pin: string): boolean => M.verifyPin(pin);
export const clearPin = (): void => M.clearPin();
export const getRules = (): Rule[] => JSON.parse(M.getRules());
export const saveRule = (r: Rule): void => M.saveRule(JSON.stringify(r));
export const deleteRule = (id: number): void => M.deleteRule(id);
export const deleteRules = (ids: number[]): void => M.deleteRules(JSON.stringify(ids));
export const setRuleEnabled = (id: number, v: boolean): void => M.setRuleEnabled(id, v);
export const setRulesEnabled = (ids: number[], v: boolean): void => M.setRulesEnabled(JSON.stringify(ids), v);
export const getHistory = (limit = 200): Hit[] => JSON.parse(M.getHistory(limit));
export const clearHistory = (): void => M.clearHistory();
export const getStats = (): Stats => JSON.parse(M.getStats());
