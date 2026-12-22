import * as FaIcons from 'react-icons/fa';
import type { IconType } from 'react-icons';

/**
 * Get React Icon component by name
 * Falls back to `fallback` (FaGift by default) if icon not found
 * `preferredIcons` is consulted FIRST (AccountForm presets), then the
 * checked `react-icons/fa` namespace, then the fallback.
 */
export const getIconComponent = (
  iconName: string,
  fallback: IconType = FaIcons.FaGift,
  preferredIcons: readonly { value: string; icon: IconType }[] = [],
): IconType => {
  const preferred = preferredIcons.find((option) => option.value === iconName);
  if (preferred) {
    return preferred.icon;
  }
  const icon = FaIcons[iconName as keyof typeof FaIcons];
  if (icon && typeof icon === 'function') {
    return icon as IconType;
  }
  return fallback;
};

/**
 * Get all available Font Awesome icon names
 */
export const getAllFaIconNames = (): string[] => {
  return Object.keys(FaIcons).filter(
    key => key.startsWith('Fa') && key !== 'FaIconContext'
  );
};

const ACCOUNT_ICON_MAP: Record<string, IconType> = {
  FaWallet: FaIcons.FaWallet,
  FaUniversity: FaIcons.FaUniversity,
  FaPiggyBank: FaIcons.FaPiggyBank,
  FaCreditCard: FaIcons.FaCreditCard,
  FaMoneyBillWave: FaIcons.FaMoneyBillWave,
  FaChartLine: FaIcons.FaChartLine,
  FaGift: FaIcons.FaGift,
  FaShieldAlt: FaIcons.FaShieldAlt,
  FaHandHoldingUsd: FaIcons.FaHandHoldingUsd,
  FaHome: FaIcons.FaHome,
  FaExclamationTriangle: FaIcons.FaExclamationTriangle,
};

/**
 * Fixed account icon allowlist (accounts list + account detail). Any name
 * outside the map falls back to FaWallet.
 */
export const getAccountIconComponent = (iconName: string): IconType => {
  return ACCOUNT_ICON_MAP[iconName] || FaIcons.FaWallet;
};

/**
 * Dashboard account cards only recognise Wallet / University / PiggyBank;
 * every other name falls back to FaWallet.
 */
export const getDashboardAccountIconComponent = (iconName: string): IconType => {
  switch (iconName) {
    case 'FaWallet':
      return FaIcons.FaWallet;
    case 'FaUniversity':
      return FaIcons.FaUniversity;
    case 'FaPiggyBank':
      return FaIcons.FaPiggyBank;
    default:
      return FaIcons.FaWallet;
  }
};

/**
 * Raw (unchecked) namespace lookup: `FaIcons[name] || fallback`. The value is
 * returned as-is when truthy, without a `typeof` or hasOwn check.
 */
export const getLegacyFaIconComponent = (
  iconName: string,
  fallback: IconType = FaIcons.FaGift,
): IconType => {
  const IconComponent = (FaIcons as Record<string, IconType>)[iconName];
  return IconComponent || fallback;
};

/**
 * Checked optional lookup: `undefined` for a falsy name, a name that is not an
 * own key of the namespace, or a value that is not a function.
 */
export const resolveFaIconComponent = (iconName?: string | null): IconType | undefined => {
  if (!iconName) return undefined;
  if (!Object.hasOwn(FaIcons, iconName)) return undefined;
  const maybeIcon = (FaIcons as Record<string, IconType>)[iconName];
  return typeof maybeIcon === 'function' ? maybeIcon : undefined;
};

/**
 * Raw optional lookup used by the transaction hooks: `undefined` for a falsy
 * name, otherwise the raw namespace value (no validation, no fallback).
 */
export const resolveLegacyFaIconComponent = (iconName?: string | null): IconType | undefined => {
  if (!iconName) return undefined;
  const iconsLibrary = FaIcons as unknown as Record<string, IconType>;
  return iconsLibrary[iconName];
};
