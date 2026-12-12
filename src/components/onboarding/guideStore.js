import { createContext, useContext } from 'react';

export const GuideContext = createContext({ progress: null, busy: false, save: async () => false });
export const useGuide = () => useContext(GuideContext);

export function useGuideListingCreated() {
  const { progress, save } = useGuide();
  return () => {
    if (['sell_create', 'sell_preview'].includes(progress?.step)) void save({ action: 'created' });
  };
}
