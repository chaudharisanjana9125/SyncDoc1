
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { GoogleLogin, type CredentialResponse } from "@react-oauth/google";
import { authService } from "../services/auth.service";
import "./LoginPage.css";

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGoogleSuccess = async (
    credentialResponse: CredentialResponse
  ) => {
    if (!credentialResponse.credential) {
      setError("Google did not provide a valid ID token.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const result = await authService.googleLogin(
        credentialResponse.credential
      );

      sessionStorage.setItem("syncdoc_token", result.token);
      sessionStorage.setItem("syncdoc_user", JSON.stringify(result.user));

      const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
      navigate(from ? `${from.pathname ?? "/dashboard"}${from.search ?? ""}` : "/dashboard", { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Google sign-in failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-card">
        <a href="/" className="login-brand">
          <span className="login-brand-mark">S</span>
          <span>sync<span>doc</span></span>
        </a>

        <div className="login-heading">
          <span className="login-eyebrow">WELCOME TO SYNCDOC</span>
          <h1>Welcome back</h1>
          <p>Sign in to access your documents and workspace.</p>
        </div>

        {error && (
          <div className="login-error" role="alert">
            {error}
          </div>
        )}

        <div className="google-login-wrapper">
          {loading ? (
            <p>Signing you in...</p>
          ) : (
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() =>
                setError("Google sign-in was unsuccessful. Please try again.")
              }
              theme="outline"
              size="large"
              shape="rectangular"
              text="signin_with"
              width="320"
            />
          )}
        </div>

        <p className="login-footer">
          By continuing, you agree to use SyncDoc responsibly.
        </p>

        <button
          className="login-home-link"
          onClick={() => navigate("/")}
        >
          Back to home
        </button>
      </section>
    </main>
  );
}

export default LoginPage;
