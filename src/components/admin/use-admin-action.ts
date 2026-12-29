import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ADMIN_QUERY_KEY, adminErrorMessage } from "@/lib/admin/api";

/** Runs one admin write and refreshes both the admin lists and the practice pages. */
export function useAdminAction() {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>, success: string): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await action();
      await Promise.all(
        [ADMIN_QUERY_KEY, ["templates"], ["exercises"]].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(success);
      return true;
    } catch (caught) {
      setError(adminErrorMessage(caught));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, run, clearError: () => setError(null) };
}
