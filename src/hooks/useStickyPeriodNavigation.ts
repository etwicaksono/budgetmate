import { useCallback } from 'react';

export function useStickyPeriodNavigation() {
  return useCallback((node: HTMLDivElement | null) => {
    const content = node?.parentElement;
    if (!node || !content) return;

    const appHeader = content.closest('.app')?.querySelector('.app-header');
    const updateHeights = () => {
      content.style.setProperty('--period-navigation-height', `${node.getBoundingClientRect().height}px`);
      if (appHeader) {
        content.style.setProperty('--period-navigation-header-height', `${appHeader.getBoundingClientRect().height}px`);
      }
    };
    updateHeights();
    const observer = new ResizeObserver(updateHeights);
    observer.observe(node, { box: 'border-box' });
    if (appHeader) observer.observe(appHeader, { box: 'border-box' });

    return () => {
      observer.disconnect();
      content.style.removeProperty('--period-navigation-height');
      content.style.removeProperty('--period-navigation-header-height');
    };
  }, []);
}
