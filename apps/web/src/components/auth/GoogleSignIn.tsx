"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Script from "next/script";

type CredentialResponse = {
  credential: string;
};

type GoogleAccounts = {
  id: {
    initialize: (options: {
      client_id: string;
      callback: (response: CredentialResponse) => void;
    }) => void;
    renderButton: (
      element: HTMLElement,
      options: {
        theme: string;
        size: string;
        text: string;
        width: number;
      },
    ) => void;
  };
};

type GoogleWindow = Window & {
  google?: {
    accounts: GoogleAccounts;
  };
};

type GoogleSignInProps = {
  onCredential: (credential: string) => Promise<void>;
  disabled?: boolean;
};

export default function GoogleSignIn({
  onCredential,
  disabled = false,
}: GoogleSignInProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  const handleCredential = useCallback(
    (response: CredentialResponse) => {
      if (response.credential) {
        void onCredential(response.credential);
      }
    },
    [onCredential],
  );

  useEffect(() => {
    if (!scriptReady || !clientId || !containerRef.current) {
      return;
    }

    const google = (window as GoogleWindow).google;

    if (!google) {
      return;
    }

    google.accounts.id.initialize({
      client_id: clientId,
      callback: handleCredential,
    });

    containerRef.current.replaceChildren();

    google.accounts.id.renderButton(containerRef.current, {
      theme: "outline",
      size: "large",
      text: "signin_with",
      width: 280,
    });
  }, [scriptReady, clientId, handleCredential]);

  if (!clientId) {
    return (
      <p className="text-sm text-red-600">
        Google client ID is not configured.
      </p>
    );
  }

  return (
    <div className={disabled ? "pointer-events-none opacity-50" : ""}>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
        onError={() => setScriptReady(false)}
      />

      <div ref={containerRef} />

      {!scriptReady && (
        <p className="mt-2 text-xs text-stone-500">Loading Google Sign-In...</p>
      )}
    </div>
  );
}
