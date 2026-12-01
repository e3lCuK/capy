import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import vaultFieldArtUrl from "@/assets/vault-field.webp";

type Mode = "login" | "register" | "forgot" | "reset";

function getTokenFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get("token");
}

interface AuthPageProps {
  initialMode?: "login" | "register";
  onBack?: () => void;
  onScreenChange?: (mode: "login" | "register") => void;
}

export default function AuthPage({ initialMode, onBack, onScreenChange }: AuthPageProps = {}) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<Mode>(() => getTokenFromUrl() ? "reset" : (initialMode ?? "login"));
  const [username, setUsername] = useState("");
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [forgotEmail, setForgotEmail] = useState("");
  const [newPw, setNewPw] = useState("");
  const [newPwConfirm, setNewPwConfirm] = useState("");
  const [resetToken] = useState<string>(() => getTokenFromUrl() ?? "");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const registerHeightRef = useRef(0);

  useEffect(() => {
    if (resetToken) setMode("reset");
  }, [resetToken]);

  useEffect(() => {
    if (resetToken) return;
    if (initialMode === "login" || initialMode === "register") setMode(initialMode);
  }, [initialMode, resetToken]);

  useLayoutEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    const card = page.querySelector<HTMLElement>(".auth-card");
    if (!card) return;

    const pin = () => {
      if (mode === "login" || mode === "register") {
        const clone = card.cloneNode(true) as HTMLElement;
        clone.setAttribute("aria-hidden", "true");
        clone.style.position = "absolute";
        clone.style.left = "0";
        clone.style.top = "0";
        clone.style.visibility = "hidden";
        clone.style.pointerEvents = "none";
        clone.style.height = "auto";
        clone.style.width = `${card.offsetWidth}px`;
        clone.querySelectorAll<HTMLElement>("[data-auth-register]").forEach((el) => {
          el.hidden = false;
        });
        clone.querySelectorAll("[data-auth-login]").forEach((el) => el.remove());
        clone.querySelectorAll(".auth-error, .auth-success").forEach((el) => el.remove());
        page.appendChild(clone);
        registerHeightRef.current = clone.offsetHeight;
        clone.remove();
      }
      const registerHeight = registerHeightRef.current;
      if (!registerHeight) return;
      const styles = getComputedStyle(page);
      const padTop = parseFloat(styles.paddingTop) || 0;
      const padBottom = parseFloat(styles.paddingBottom) || 0;
      const available = page.clientHeight - padTop - padBottom;
      const gap = Math.max(0, (available - registerHeight) / 2);
      page.style.setProperty("--auth-top-gap", `${gap}px`);
    };

    pin();
    const observer = new ResizeObserver(pin);
    observer.observe(page);
    return () => observer.disconnect();
  }, [mode]);

  function switchMode(m: Mode) {
    setMode(m);
    setError("");
    setSuccess("");
    if (!resetToken && (m === "login" || m === "register")) onScreenChange?.(m);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (mode === "register" && password !== confirm) {
      setError("Пароли не совпадают");
      return;
    }
    if (mode === "reset" && newPw !== newPwConfirm) {
      setError("Пароли не совпадают");
      return;
    }

    setBusy(true);
    try {
      if (mode === "login") {
        await login(username.trim(), password);
      } else if (mode === "register") {
        await register(username.trim(), nickname.trim(), password);
      } else if (mode === "forgot") {
        await api.forgotPassword(forgotEmail.trim());
        setSuccess("Если этот email зарегистрирован, письмо уже в пути. Проверьте почту.");
      } else if (mode === "reset") {
        await api.resetPassword(resetToken, newPw);
        setSuccess("Пароль изменён! Теперь можно войти.");
        window.history.replaceState({}, "", window.location.pathname);
      }
    } catch (err: any) {
      setError(err.message || "Ошибка");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="kapitsa-stage auth-page onboarding-page kapitsa-field-bg" ref={pageRef}>
      <div className="auth-card onboarding-center kapitsa-card">

        {onBack && (
          <button className="auth-back-btn" type="button" onClick={onBack}>← Назад</button>
        )}

        <div className="onboarding-header">
          <img
            className="onboarding-icon"
            src={vaultFieldArtUrl}
            width={88}
            height={88}
            alt=""
            draggable={false}
          />
          <div>
            <h1 className="onboarding-title">Капица</h1>
            <p className="onboarding-tagline">Растите капитал играючи</p>
          </div>
        </div>

        {mode !== "forgot" && mode !== "reset" && (
          <div className="auth-tabs">
            <button
              className={`auth-tab${mode === "login" ? " auth-tab-active" : ""}`}
              onClick={() => switchMode("login")}
              type="button"
            >
              Войти
            </button>
            <button
              className={`auth-tab${mode === "register" ? " auth-tab-active" : ""}`}
              onClick={() => switchMode("register")}
              type="button"
            >
              Зарегистрироваться
            </button>
          </div>
        )}

        {mode === "forgot" && (
          <div className="auth-mode-title">Восстановление пароля</div>
        )}
        {mode === "reset" && (
          <div className="auth-mode-title">Новый пароль</div>
        )}

        <form className="auth-form" onSubmit={handleSubmit} autoComplete="off">
          {(mode === "login" || mode === "register") && (
            <div className="auth-field">
              <label className="auth-label">Логин</label>
              <input
                className="auth-input"
                type="text"
                placeholder="Латиница, цифры"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoFocus
              />
            </div>
          )}

          {(mode === "login" || mode === "register") && (
            <div className="auth-field" hidden={mode !== "register"} data-auth-register="">
              <label className="auth-label">Ник</label>
              <input
                className="auth-input"
                type="text"
                placeholder="Ваше отображаемое имя"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                required={mode === "register"}
                disabled={mode !== "register"}
              />
            </div>
          )}

          {(mode === "login" || mode === "register") && (
            <div className="auth-field">
              <label className="auth-label">Пароль</label>
              <input
                className="auth-input"
                type="password"
                placeholder={mode === "register" ? "Не менее 6 символов" : "Введите ваш пароль"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          )}

          {(mode === "login" || mode === "register") && (
            <div className="auth-field" hidden={mode !== "register"} data-auth-register="">
              <label className="auth-label">Повторить пароль</label>
              <input
                className="auth-input"
                type="password"
                placeholder="Повторите введённый пароль"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required={mode === "register"}
                disabled={mode !== "register"}
              />
            </div>
          )}

          {mode === "forgot" && (
            <div className="auth-field">
              <label className="auth-label">Email</label>
              <input
                className="auth-input"
                type="email"
                placeholder="email@example.com"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                required
                autoFocus
              />
            </div>
          )}

          {mode === "reset" && (
            <>
              <div className="auth-field">
                <label className="auth-label">Новый пароль</label>
                <input
                  className="auth-input"
                  type="password"
                  placeholder="Не менее 6 символов"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="auth-field">
                <label className="auth-label">Повторите пароль</label>
                <input
                  className="auth-input"
                  type="password"
                  placeholder="Повторите новый пароль"
                  value={newPwConfirm}
                  onChange={(e) => setNewPwConfirm(e.target.value)}
                  required
                />
              </div>
            </>
          )}

          {error && <p className="auth-error">{error}</p>}
          {success && <p className="auth-success">{success}</p>}

          {!(mode === "forgot" && success) && !(mode === "reset" && success) && (
            <button className="auth-submit onboarding-start-btn" type="submit" disabled={busy}>
              {busy ? "..." :
                mode === "login" ? "Войти" :
                mode === "register" ? "Зарегистрироваться" :
                mode === "forgot" ? "Отправить письмо" :
                "Сохранить пароль"}
            </button>
          )}
        </form>

        {mode === "login" && (
          <button className="auth-forgot-link" type="button" data-auth-login="" onClick={() => switchMode("forgot")}>
            Забыли пароль?
          </button>
        )}

        {(mode === "forgot" || mode === "reset") && (
          <button className="auth-forgot-link" type="button" onClick={() => switchMode("login")}>
            ← Войти
          </button>
        )}

        {mode === "reset" && error && (
          <button className="auth-forgot-link" type="button" onClick={() => switchMode("forgot")}>
            Запросить новую ссылку
          </button>
        )}

        {mode === "reset" && success && (
          <button className="auth-submit onboarding-start-btn" style={{ marginTop: 8 }} type="button" onClick={() => switchMode("login")}>
            Войти
          </button>
        )}
      </div>
    </div>
  );
}
