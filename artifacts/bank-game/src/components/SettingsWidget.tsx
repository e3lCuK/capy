import { useState } from "react";
import { useAuth } from "@/lib/auth";
import HudNoticeOutline from "@/components/HudNoticeOutline";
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
}

export default function SettingsWidget({
  onClose,
  onOpenDailyReward,
  dailyAvailable,
  showDailyReward = true,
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
  }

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

  if (panel === "email") {
    return (
      <div className="settings-widget">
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
    );
  }

  if (panel === "password") {
    return (
      <div className="settings-widget">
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
    );
  }

  return (
    <div className="settings-widget">
      <div className="settings-icon-row">
        {showDailyReward ? (
          <button
            type="button"
            className="settings-action-btn"
            data-settings-daily="true"
            onClick={onOpenDailyReward}
            title="Ежедневные награды"
          >
            <img className="game-hud-art" src={hudBellArtUrl} alt="" draggable={false} />
            {dailyAvailable ? <HudNoticeOutline /> : null}
          </button>
        ) : null}
        <button className="settings-action-btn" onClick={() => setPanel("email")} title="Почта">
          <img className="game-hud-art" src={hudMailArtUrl} alt="" draggable={false} />
        </button>
        <button className="settings-action-btn" onClick={() => setPanel("password")} title="Пароль">
          <img className="game-hud-art" src={hudLockArtUrl} alt="" draggable={false} />
        </button>
        <button className="settings-action-btn settings-action-logout" onClick={() => logout()} title="Выйти">
          <img className="game-hud-art" src={hudLogoutArtUrl} alt="" draggable={false} />
        </button>
      </div>
    </div>
  );
}
