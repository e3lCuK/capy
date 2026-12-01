import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "..");
const auth = readFileSync(resolve(root, "pages/AuthPage.tsx"), "utf8");
const css = readFileSync(resolve(root, "bank.css"), "utf8");
const app = readFileSync(resolve(root, "App.tsx"), "utf8");

describe("auth pages match the welcome card", () => {
  it("uses the welcome mark, title, and grass page", () => {
    expect(auth).toContain(
      'className="kapitsa-stage auth-page onboarding-page kapitsa-field-bg"',
    );
    expect(auth).toContain('className="auth-card onboarding-center kapitsa-card"');
    expect(auth).toContain("vault-field.webp");
    expect(auth).toContain('className="onboarding-icon"');
    expect(auth).toContain("width={88}");
    expect(auth).toContain("height={88}");
    expect(auth).not.toContain("landing-farm-mark.webp");
    expect(auth).toContain("Капица");
    expect(auth).toContain("Растите капитал играючи");
    expect(auth).not.toContain("Росток");
    expect(auth).not.toContain("RostokTreeIcon");
    expect(auth).toContain('className="auth-submit onboarding-start-btn"');
    expect(auth).toContain("Войти");
    expect(auth).toContain("Зарегистрироваться");
  });

  it("keeps login and register behavior and a compact scrolling card", () => {
    expect(auth).toContain("await login(username.trim(), password)");
    expect(auth).toContain("await register(username.trim(), nickname.trim(), password)");
    expect(auth).toContain('if (mode === "register" && password !== confirm)');
    expect(css).toMatch(/\.onboarding-icon\s*\{[^}]*width:\s*88px/s);
    expect(css).toMatch(/\.onboarding-icon\s*\{[^}]*height:\s*88px/s);
    expect(css).toMatch(/\.auth-page \.auth-tabs\s*\{[^}]*background:\s*#f1ddbf/s);
    expect(css).toMatch(/\.onboarding-rate-badge,\s*\.auth-page \.auth-tabs\s*\{[^}]*background:\s*var\(--onb-card\)/s);
    expect(css).toMatch(/\.onboarding-rate-badge,\s*\.auth-page \.auth-tabs\s*\{[^}]*border:\s*2px solid #efd3ae/s);
    expect(css).toMatch(/\.onboarding-rate-badge,\s*\.auth-page \.auth-tabs\s*\{[^}]*inset 0 2px 0 rgba\(255, 250, 240, 0\.85\)/s);
    expect(css).toContain("--kapitsa-card-bg: #faedda");
    expect(css).toContain("--kapitsa-card-radius: 22px");
    expect(css).toContain("0 0 0 1px #efd0a4");
    expect(css).toMatch(/\.kapitsa-card\s*\{[^}]*background:\s*var\(--kapitsa-card-bg\)/s);
    expect(css).toMatch(/\.kapitsa-card\s*\{[^}]*border-radius:\s*var\(--kapitsa-card-radius\)/s);
    expect(css).toMatch(/\.kapitsa-card\s*\{[^}]*box-shadow:\s*var\(--kapitsa-card-shadow\)/s);
    expect(css).toMatch(/\.auth-page\.onboarding-page\s*\{[^}]*overflow-y:\s*auto/s);
    expect(css).toMatch(/\.auth-page\.onboarding-page::before\s*\{[^}]*height:\s*var\(--auth-top-gap/s);
    expect(auth).toContain("--auth-top-gap");
    expect(auth).toContain("data-auth-register");
    expect(auth).toContain('required={mode === "register"}');
    expect(auth).toContain('disabled={mode !== "register"}');
    expect(css).toMatch(/\.auth-page \.auth-card\.onboarding-center\s*\{[^}]*width:\s*min\(420px,\s*100%\)/s);
    expect(css).toMatch(/\.auth-page \.auth-card\.onboarding-center\s*\{[^}]*flex:\s*0 0 auto/s);
  });

  it("does not change how the app opens login or registration", () => {
    expect(app).toContain('onRegister={() => setScreen("register")}');
    expect(app).toContain('onLogin={() => setScreen("login")}');
    expect(app).toContain("<AuthPage");
  });
});
