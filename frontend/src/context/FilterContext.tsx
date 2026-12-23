import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { apiFetch } from "../lib/api";
import type { FilterOptions, GlobalFilterState } from "../types";
import { useAuth } from "./AuthContext";

const INITIAL_FILTERS: GlobalFilterState = {
  date_from: "",
  date_to: "",
  year: "",
  branch: "",
  sales_person: "",
  product: "",
  product_category: "",
  customer_category: "",
  customer_status: "",
  data_mode: "live",
};

interface FilterContextValue {
  filters: GlobalFilterState;
  options: FilterOptions | null;
  setFilter: <K extends keyof GlobalFilterState>(key: K, value: GlobalFilterState[K]) => void;
  resetFilters: () => void;
  refreshOptions: () => Promise<void>;
  activeFilterCount: number;
  version: number;
  bumpDataVersion: () => void;
}

const FilterContext = createContext<FilterContextValue | null>(null);

export const FilterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [filters, setFilters] = useState<GlobalFilterState>(INITIAL_FILTERS);
  const [options, setOptions] = useState<FilterOptions | null>(null);
  const [version, setVersion] = useState(0);

  const refreshOptions = useCallback(async () => {
    if (!user) return;
    const params = new URLSearchParams();
    if (filters.data_mode === "sample") params.set("only_sample", "true");
    if (filters.data_mode === "all") params.set("include_sample", "true");
    try {
      const data = await apiFetch<FilterOptions>(`/api/filters?${params.toString()}`);
      setOptions(data);
    } catch {
      // handled gracefully by page-level errors
    }
  }, [user, filters.data_mode]);

  useEffect(() => {
    refreshOptions();
  }, [refreshOptions, version]);

  const setFilter = <K extends keyof GlobalFilterState>(key: K, value: GlobalFilterState[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setFilters((prev) => ({ ...INITIAL_FILTERS, data_mode: prev.data_mode }));
  };

  const bumpDataVersion = () => setVersion((v) => v + 1);

  const activeFilterCount = [
    filters.date_from,
    filters.date_to,
    filters.year,
    filters.branch,
    filters.sales_person,
    filters.product,
    filters.product_category,
    filters.customer_category,
    filters.customer_status,
  ].filter(Boolean).length;

  return (
    <FilterContext.Provider
      value={{
        filters,
        options,
        setFilter,
        resetFilters,
        refreshOptions,
        activeFilterCount,
        version,
        bumpDataVersion,
      }}
    >
      {children}
    </FilterContext.Provider>
  );
};

export const useFilters = (): FilterContextValue => {
  const ctx = useContext(FilterContext);
  if (!ctx) throw new Error("useFilters must be used inside FilterProvider");
  return ctx;
};
