"use client";

import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { AppStoreProvider } from "@/lib/store/app-store";
import { StoreErrorBanner } from "@/components/layout/store-error-banner";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
        <AppStoreProvider>
          {children}
          <StoreErrorBanner />
        </AppStoreProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
