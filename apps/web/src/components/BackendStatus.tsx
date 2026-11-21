
"use client";

import { useEffect, useState } from "react";
import { getBackendHealth } from "@/lib/api";

type ConnectionStatus =
  | "checking"
  | "connected"
  | "disconnected";

export default function BackendStatus() {
  const [status, setStatus] =
    useState<ConnectionStatus>("checking");

  const [service, setService] = useState("");
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchHealth() {
      try {
        const data = await getBackendHealth(
          controller.signal
        );

        if (controller.signal.aborted) return;

        if (data.status === "healthy") {
          setService(data.service);
          setStatus("connected");
        } else {
          throw new Error("Backend is not healthy");
        }
      } catch (err) {
        if (controller.signal.aborted) return;

        setStatus("disconnected");
        setError(
          err instanceof Error
            ? err.message
            : "Unknown connection error"
        );
      }
    }

    void fetchHealth();

    return () => {
      controller.abort();
    };
  }, [retryCount]);

  function handleRetry() {
    setStatus("checking");
    setService("");
    setError("");
    setRetryCount((previous) => previous + 1);
  }

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-stone-900">
        Backend Connection
      </h2>

      <p className="mt-2 text-sm text-stone-500">
        Connection between Next.js and FastAPI
      </p>

      <div className="mt-5 flex items-center gap-3">
        <span
          className={`h-3 w-3 rounded-full ${
            status === "connected"
              ? "bg-emerald-500"
              : status === "checking"
                ? "bg-amber-400"
                : "bg-red-500"
          }`}
        />

        <span className="text-sm font-medium text-stone-800">
          {status === "connected"
            ? "Connected to FastAPI"
            : status === "checking"
              ? "Checking connection..."
              : "Backend disconnected"}
        </span>
      </div>

      {status === "connected" && (
        <p className="mt-3 text-sm text-stone-500">
          Service: {service}
        </p>
      )}

      {status === "disconnected" && (
        <p className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={handleRetry}
        disabled={status === "checking"}
        className="mt-5 rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-700 disabled:opacity-50"
      >
        {status === "checking"
          ? "Checking..."
          : "Check Again"}
      </button>
    </div>
  );
}
