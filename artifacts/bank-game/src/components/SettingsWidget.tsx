import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import HudIconButton from "@/components/HudIconButton";
import hudBellArtUrl from "@/assets/hud-bell.webp";
import hudMailArtUrl from "@/assets/hud-mail.webp";
import hudLockArtUrl from "@/assets/hud-lock.webp";
import hudLogoutArtUrl from "@/assets/hud-logout.webp";
import hudCheckArtUrl from "@/assets/hud-check.webp";
import hudCloseArtUrl from "@/assets/hud-close.webp";

type SettingsPanel = "email" | "password" | null;

interface SettingsWidgetProps {
  onClose: () => void;
  onOpenDailyReward: () => void;
  dailyAvailable: boolean;
  /** Visit-day bell. Omitted during the tutorial; the main game keeps it. */
  showDailyReward?: boolean;
  /** Bumped by the field when another window opens or the player taps outside. */
  resetEpoch?: number;
  onPanelChange?: (open: boolean) => void;
  /** Mail or password is about to open. The four buttons stay on screen. */
  onOpenForm?: () => void;
}

export default function SettingsWidget({
  onClose,
  onOpenDailyReward,
  dailyAvailable,
  showDailyReward = true,
  resetEpoch = 0,
  onPanelChange,
  onOpenForm,
}: SettingsWidgetProps) {
  const { logout, updateEmail, changePassword } = useAuth();
  const [panel, setPanel] = useState<SettingsPanel>(null);

  const [emailVal, setEmailVal] = useState("");
  const [emailErr, setEmailErr] = useState("");
  const [emailOk, setEmailOk] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);

  const [newPw, setNewPw] = useState("");
  const [pwErr, setPwErr] = useState("");
  const [pwOk, setPwOk] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);

  function close() {
    setPanel(null);
    setEmailVal(""); setEmailErr(""); setEmailOk(false);
    setNewPw(""); setPwErr(""); setPwOk(false);
    onClose();
  }

  useEffect(() => {
    setPanel(null);
    setEmailVal(""); setEmailErr(""); setEmailOk(false);
    setNewPw(""); setPwErr(""); setPwOk(false);
  }, [resetEpoch]);

  useEffect(() => {
    onPanelChange?.(panel !== null);
  }, [panel, onPanelChange]);

  async function saveEmail() {
    if (emailBusy) return;
    setEmailBusy(true); setEmailErr(""); setEmailOk(false);
    try {
      await updateEmail(emailVal.trim());
      setEmailOk(true);
    } catch (e: any) { setEmailErr(e.message ?? "Ошибка"); }
    finally { setEmailBusy(false); }
  }

  async function savePw() {
    if (pwBusy || !newPw) return;
    setPwBusy(true); setPwErr(""); setPwOk(false);
    try {
      await changePassword("", newPw);
      setPwOk(true);
      setNewPw("");
    } catch (e: any) { setPwErr(e.message ?? "Ошибка"); }
    finally { setPwBusy(false); }
  }

  return (
    <div className="settings-widget">
      {panel === "email" ? (
        <div className="settings-account-form">
          <div className="settings-icon-row">
            <input
              className="settings-input"
              type="email"
              value={emailVal}
              onChange={e => { setEmailVal(e.target.value); setEmailErr(""); setEmailOk(false); }}
              placeholder="email@example.com"
              autoFocus
              onKeyDown={e => e.key === "Enter" && saveEmail()}
            />
            <button className="settings-save-sm" onClick={saveEmail} disabled={emailBusy} title="Сохранить">
              {emailBusy ? "…" : <img className="game-hud-art" src={hudCheckArtUrl} alt="" draggable={false} />}
            </button>
            <button className="settings-save-sm settings-close-sm" onClick={close} title="Закрыть">
              <img className="game-hud-art" src={hudCloseArtUrl} alt="" draggable={false} />
            </button>
          </div>
          {emailErr && <p className="settings-err">{emailErr}</p>}
          {emailOk && <p className="settings-ok">Сохранено ✓</p>}
        </div>
      ) : null}
      {panel === "password" ? (
        <div className="settings-account-form">
          <div className="settings-icon-row">
            <input
              className="settings-input"
              type="password"
              value={newPw}
              onChange={e => { setNewPw(e.target.value); setPwErr(""); setPwOk(false); }}
              placeholder="Новый пароль"
              autoFocus
              onKeyDown={e => e.key === "Enter" && savePw()}
            />
            <button className="settings-save-sm" onClick={savePw} disabled={pwBusy} title="Сохранить">
              {pwBusy ? "…" : <img className="game-hud-art" src={hudCheckArtUrl} alt="" draggable={false} />}
            </button>
            <button className="settings-save-sm settings-close-sm" onClick={close} title="Закрыть">
              <img className="game-hud-art" src={hudCloseArtUrl} alt="" draggable={false} />
            </button>
          </div>
          {pwErr && <p className="settings-err">{pwErr}</p>}
          {pwOk && <p className="settings-ok">Сохранено ✓</p>}
        </div>
      ) : null}
      {showDailyReward ? (
        <HudIconButton
          artUrl={hudBellArtUrl}
          data-settings-daily="true"
          data-account-notices="true"
          aria-label="Уведомления"
          title="Уведомления"
          notice={dailyAvailable}
          onClick={() => {
            close();
            onOpenDailyReward();
          }}
        />
      ) : null}
      <HudIconButton
        artUrl={hudMailArtUrl}
        data-account-mail="true"
        aria-label="Почта"
        title="Почта"
        onClick={() => {
          if (panel === "email") {
            setPanel(null);
            return;
          }
          onOpenForm?.();
          setPanel("email");
        }}
      />
      <HudIconButton
        artUrl={hudLockArtUrl}
        data-account-security="true"
        aria-label="Безопасность"
        title="Безопасность"
        onClick={() => {
          if (panel === "password") {
            setPanel(null);
            return;
          }
          onOpenForm?.();
          setPanel("password");
        }}
      />
      <HudIconButton
        artUrl={hudLogoutArtUrl}
        data-account-logout="true"
        aria-label="Выход из аккаунта"
        title="Выход из аккаунта"
        onClick={() => logout()}
      />
    </div>
  );
}
