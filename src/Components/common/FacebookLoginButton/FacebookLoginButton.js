import React, { useContext, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { store as loginStore } from "../../Login/LoginContainer";
import { store as registerStore } from "../../Register/RegisterContainer";
import { ReactComponent as FacebookLogoIcon } from "../../../assets/facebook-logo.svg";
import { HANDLE_SOCIAL_LOGIN, SHOW_ALERT } from "../../../utils/action-types";
import { getPageOrDefaultLanguage } from "../../../utils/utils";

/**
 * Loads the Facebook SDK script.
 * Replaces the deprecated react-facebook-login library.
 */
const loadFacebookSdk = (appId, language) => {
  return new Promise((resolve) => {
    if (window.FB) {
      return resolve();
    }

    window.fbAsyncInit = () => {
      window.FB.init({
        appId,
        cookie: true,
        xfbml: false,
        version: "v18.0"
      });
      resolve();
    };

    const script = document.createElement("script");
    script.src = `https://connect.facebook.net/${language}/sdk.js`;
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  });
};

export const FacebookLoginButton = ({
  label = "Facebook",
  className = "",
  labelClassName = "",
  iconClassName = ""
}) => {
  const { t } = useTranslation("login");
  const facebookAppId = window.Pelcro.site.read()?.facebook_app_id;

  const { dispatch: loginDispatch } = useContext(loginStore);
  const { dispatch: registerDispatch } = useContext(registerStore);

  useEffect(() => {
    if (!facebookAppId) return;
    loadFacebookSdk(facebookAppId, getPageOrDefaultLanguage());
  }, [facebookAppId]);

  const handleSuccess = useCallback(
    (facebookUser) => {
      if (!facebookUser?.email) {
        const errorAction = {
          type: SHOW_ALERT,
          payload: {
            type: "error",
            content: t("errors.facebookNoEmail")
          }
        };
        loginDispatch?.(errorAction);
        registerDispatch?.(errorAction);
        return;
      }

      const socialLoginPayload = {
        type: HANDLE_SOCIAL_LOGIN,
        payload: {
          idpName: "facebook",
          idpToken: facebookUser?.accessToken,
          email: facebookUser?.email,
          firstName: facebookUser?.first_name,
          lastName: facebookUser?.last_name
        }
      };

      loginDispatch?.(socialLoginPayload);
      registerDispatch?.(socialLoginPayload);
    },
    [loginDispatch, registerDispatch, t]
  );

  const handleClick = () => {
    if (!window.FB) return;

    window.FB.login(
      (response) => {
        if (response.authResponse) {
          window.FB.api(
            "/me",
            { fields: "first_name,last_name,email,picture" },
            (userInfo) => {
              handleSuccess({
                ...userInfo,
                accessToken: response.authResponse.accessToken
              });
            }
          );
        }
      },
      { scope: "email,public_profile" }
    );
  };

  return facebookAppId ? (
    <button
      onClick={handleClick}
      className={`plc-flex plc-items-center plc-justify-center plc-p-3 plc-space-x-3 plc-text-gray-700 plc-border plc-border-gray-200 plc-rounded-3xl hover:plc-bg-gray-200 pelcro-facebook-login ${className}`}
    >
      <FacebookLogoIcon
        className={`plc-w-3 plc-h-auto pelcro-facebook-login-icon ${iconClassName}`}
      />
      <p className={`pelcro-facebook-login-label ${labelClassName}`}>
        {label}
      </p>
    </button>
  ) : null;
};
