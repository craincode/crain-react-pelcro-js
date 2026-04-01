import React, { useContext, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { store as loginStore } from "../../Login/LoginContainer";
import { store as registerStore } from "../../Register/RegisterContainer";
import { ReactComponent as GoogleLogoIcon } from "../../../assets/google-logo.svg";
import { HANDLE_SOCIAL_LOGIN, SHOW_ALERT } from "../../../utils/action-types";

/**
 * Loads the Google Identity Services (GIS) SDK script.
 * Replaces the deprecated gapi-based Google Sign-In.
 */
const loadGoogleIdentityScript = () => {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts) {
      return resolve();
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
};

/**
 * Decodes a JWT token payload (Google credential response).
 */
const decodeJwtPayload = (token) => {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
};

export const GoogleLoginButton = ({
  label = "Google",
  className = "",
  labelClassName = "",
  iconClassName = ""
}) => {
  const { t } = useTranslation("login");
  const googleClientId = window.Pelcro.site.read()?.google_app_id;

  const { dispatch: loginDispatch } = useContext(loginStore);
  const { dispatch: registerDispatch } = useContext(registerStore);

  const handleCredentialResponse = useCallback(
    (response) => {
      const profile = decodeJwtPayload(response.credential);

      if (!profile?.email) {
        const errorAction = {
          type: SHOW_ALERT,
          payload: {
            type: "error",
            content: t("errors.googleNoEmail")
          }
        };
        loginDispatch?.(errorAction);
        registerDispatch?.(errorAction);
        return;
      }

      const socialLoginPayload = {
        type: HANDLE_SOCIAL_LOGIN,
        payload: {
          idpName: "google",
          idpToken: response.credential,
          email: profile.email,
          firstName: profile.given_name,
          lastName: profile.family_name
        }
      };

      loginDispatch?.(socialLoginPayload);
      registerDispatch?.(socialLoginPayload);
    },
    [loginDispatch, registerDispatch, t]
  );

  useEffect(() => {
    if (!googleClientId) return;

    loadGoogleIdentityScript().then(() => {
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: handleCredentialResponse
      });
    });
  }, [googleClientId, handleCredentialResponse]);

  const handleClick = () => {
    if (!window.google?.accounts) return;

    window.google.accounts.id.prompt((notification) => {
      if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
        // Fallback: use the popup flow if One Tap is not available
        window.google.accounts.id.prompt();
      }
    });
  };

  return googleClientId ? (
    <button
      onClick={handleClick}
      className={`plc-flex plc-items-center plc-justify-center plc-p-3 plc-space-x-3 plc-text-gray-700 plc-border plc-border-gray-200 plc-rounded-3xl hover:plc-bg-gray-200 pelcro-google-login ${className}`}
    >
      <GoogleLogoIcon
        className={`plc-w-6 plc-h-auto pelcro-google-login-icon" ${iconClassName}`}
      />
      <p className={`pelcro-google-login-label ${labelClassName}`}>
        {label}
      </p>
    </button>
  ) : null;
};
