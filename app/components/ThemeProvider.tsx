"use client";

import React, { ReactNode, useEffect, useState } from "react";

import { safeLocalStorage } from "@/lib/safe-local-storage";

export type Theme = "light" | "dark";

const THEME_STORAGE_KEY = "theme-preference";

type ThemeContextType = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = React.createContext<ThemeContextType | undefined>(undefined);

const applyTheme = (selectedTheme: Theme) => {
  const htmlElement = document.documentElement;
  if (selectedTheme === "dark") {
    htmlElement.classList.add("dark");
  } else {
    htmlElement.classList.remove("dark");
  }
};

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const stored = (safeLocalStorage.getItem(THEME_STORAGE_KEY) as Theme) || "light";
    setTheme(stored);
    applyTheme(stored);
  }, []);

  const updateTheme = (newTheme: Theme) => {
    setTheme(newTheme);
    safeLocalStorage.setItem(THEME_STORAGE_KEY, newTheme);
    applyTheme(newTheme);
  };

  // Always the same element: swapping it for another type once mounted would
  // make React unmount and remount the whole app below it.
  return (
    <ThemeContext.Provider value={{ theme, setTheme: updateTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = React.useContext(ThemeContext);
  // For tests and edge cases, return a default value instead of throwing
  if (!context) {
    return { theme: "light" as const, setTheme: () => {} };
  }
  return context;
};
