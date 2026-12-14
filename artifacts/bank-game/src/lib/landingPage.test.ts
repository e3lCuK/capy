import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "..");
const page = readFileSync(resolve(root, "pages/LandingPage.tsx"), "utf8");
const css = readFileSync(resolve(root, "bank.css"), "utf8");
const onboarding = readFileSync(resolve(root, "pages/OnboardingPage.tsx"), "utf8");
const auth = readFileSync(resolve(root, "pages/AuthPage.tsx"), "utf8");
const app = readFileSync(resolve(root, "App.tsx"), "utf8");

describe("landing page matches the demo-account screen", () => {
  it("keeps one start button and the demo-account background card", () => {
    expect(page).toContain('className="kapitsa-stage onboarding-page landing-page kapitsa-field-bg"');
    expect(page).toContain('className="onboarding-center kapitsa-card"');
    expect(page).toContain('className="onboarding-start-btn"');
    expect(page).toContain("Начать играть");
    expect(page).toContain("Капица");
    expect(page).not.toContain("Росток");
    expect(page).toContain("vault-field.webp");
    expect(page).not.toContain("landing-farm-mark.webp");
    expect(css).toMatch(/\.landing-page \.landing-mark\s*\{[^}]*width:\s*min\(181px,\s*100%/s);
    expect(css).toMatch(/\.landing-page \.landing-mark\s*\{[^}]*object-fit:\s*contain/s);
    expect(page).toContain("Растите капитал играючи");
    expect(page).toContain("Игра, в которой накопления превращаются в развитие фермы");
    expect(page).not.toContain("Капица — игра");
    expect(page).toContain("onClick={onRegister}");
    expect(page.match(/onboarding-start-btn/g)?.length).toBe(1);
    expect(page).not.toContain("Что такое");
    expect(page).not.toContain("Как это работает");
    expect(page).not.toContain("onClick={onLogin}");
  });

  it("shrinks the desktop start card without scaling the field", () => {
    const desktop = css.slice(css.indexOf("Desktop letterbox"));
    expect(desktop).toContain("@media (min-width: 720px) and (min-height: 501px)");
    expect(desktop).toContain("zoom: 0.78");
    expect(desktop).toContain("--game-card-w: min(262px, 56vw)");
    expect(desktop).toContain("--hud-gear-size: clamp(32px, 7.2cqi, 34px)");
    expect(desktop).toContain(".game-info-card {");
    expect(desktop).toMatch(
      /\.game-info-card \{\s*width: min\(336px, 72vw\);\s*max-width: min\(336px, 72vw\);\s*zoom: 0\.78;/,
    );
    const game = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
    expect(game).toContain('className="game-info-card streak-widget-modal"');
    expect(game).toContain('className="game-info-card inc-modal"');
    expect(desktop).not.toMatch(/\.streak-widget-modal \{\s*zoom:/);
    expect(desktop).toContain("max-height: calc(min(64vh, 500px) / 0.78)");
    const objectZoom = desktop.slice(
      desktop.indexOf(".warehouse-window,"),
      desktop.indexOf(".game-area {"),
    );
    expect(objectZoom).toContain("zoom: 0.624");
    expect(objectZoom).not.toContain("zoom: 0.78");
    expect(css).toContain("--field-iso-tree-scale: 1.5");
    expect(css).toContain("--field-world-width: 1920px");
  });

  it("reuses the grass field without a new texture", () => {
    const field = css.slice(
      css.indexOf(".kapitsa-field-bg {"),
      css.indexOf(".kapitsa-field-bg {") + 400,
    );
    expect(field).toContain('url("./assets/world-ground.webp")');
    expect(field).toContain("background-size: cover");
    expect(field).toContain("background-position: center");
    expect(css).toContain(".bank-app:has(.onboarding-page)");
    expect(css).toContain(".kapitsa-stage {");
    expect(css).toContain("max-width: 1920px");
    expect(css).toContain("max-height: 1080px");
    expect(css).toContain(".landing-page.onboarding-page");
    expect(css).toContain("overflow-x: hidden");
    expect(onboarding).toContain("kapitsa-stage");
    expect(auth).toContain("kapitsa-stage");
    expect(app).toContain("kapitsa-stage");
  });

  it("does not rewrite the demo-account, login, or routing screens", () => {
    expect(onboarding).toContain("kapitsa-card");
    expect(onboarding).toContain("vault-field.webp");
    expect(onboarding).toContain("width={88}");
    expect(onboarding).toContain("height={88}");
    expect(app).toContain("vault-field.webp");
    expect(app).not.toContain("landing-farm-mark.webp");
    expect(app).toContain("boot-progress-track.webp");
    expect(app).toContain("boot-progress-fill.webp");
    expect(app).not.toContain("Загрузка...");
    expect(app).toContain("Ошибка загрузки");
    expect(onboarding).toContain("Открыть демо-счёт");
    expect(onboarding).toContain("Открыть счёт");
    expect(auth).toContain("Войти");
    expect(auth).toContain("Зарегистрироваться");
    expect(app).toContain('onRegister={() => setScreen("register")}');
    expect(app).toContain('onLogin={() => setScreen("login")}');
    expect(app).toContain('get("auth")');
  });
});
