import landingFarmMarkUrl from "@/assets/landing-farm-mark.webp";

interface Props {
  onLogin: () => void;
  onRegister: () => void;
}

export default function LandingPage({ onRegister }: Props) {
  return (
    <div className="bank-app">
      <div className="kapitsa-stage onboarding-page landing-page kapitsa-field-bg">
        <div className="onboarding-center kapitsa-card">
          <div className="onboarding-header">
            <img
              className="landing-mark"
              src={landingFarmMarkUrl}
              alt=""
              draggable={false}
            />
            <div>
              <h1 className="onboarding-title">Капица</h1>
              <p className="onboarding-tagline">Растите капитал играючи</p>
            </div>
          </div>
          <p className="landing-lead">
            Игра, в которой накопления превращаются в развитие фермы.
            Размещайте виртуальный капитал, получайте энергию, играйте в мини-игры
            и развивайте своё хозяйство.
          </p>
          <button type="button" className="onboarding-start-btn" onClick={onRegister}>
            Начать играть
          </button>
        </div>
      </div>
    </div>
  );
}
