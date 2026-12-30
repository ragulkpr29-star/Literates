import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { DEFAULT_STORE_SETTINGS } from '../lib/constants';
import { fetchStoreSettings } from '../services/catalogueService';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_STORE_SETTINGS);
  const [loading, setLoading] = useState(true);

  const refreshSettings = useCallback(async () => {
    try {
      const data = await fetchStoreSettings();
      setSettings(data);
    } catch {
      setSettings(DEFAULT_STORE_SETTINGS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  return (
    <StoreContext.Provider value={{ settings, loading, refreshSettings }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
