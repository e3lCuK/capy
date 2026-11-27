import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import AppleBasket, { WarehouseStageArt } from "@/components/AppleBasket";

const root = resolve(__dirname, "..");
const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");
const basketSrc = readFileSync(
  resolve(root, "components/AppleBasket.tsx"),
  "utf8",
);
const factorySrc = readFileSync(resolve(root, "components/Factory.tsx"), "utf8");

describe("AppleBasket on play field", () => {
  it("topbar no longer has apple progress row", () => {
    expect(pageSrc).not.toContain("progress-row-apples");
    expect(pageSrc).not.toContain("growth-info-btn-plus");
  });

  it("GamePage mounts AppleBasket: warehouse on art", () => {
    expect(pageSrc).toContain('from "@/components/AppleBasket"');
    expect(pageSrc).toContain("<AppleBasket");
    expect(pageSrc).not.toContain("onShopClick");
    expect(pageSrc).not.toContain('data-field-shop-btn="true"');
    expect(pageSrc).not.toContain("setShowShop");
    expect(pageSrc).not.toContain("ShopModal");
    expect(pageSrc).toContain('enterFieldMode("warehouse")');
    expect(pageSrc).toContain("dropHighlight={appleDropTargetActive}");
    expect(pageSrc).toContain("data-apple-basket-popup");
    expect(pageSrc).toContain("apple-basket-popup-slot");
    expect(pageSrc).toContain(
      'metelkaFieldOnly ? " game-area--metelka-cleaning"',
    );
    expect(pageSrc).toContain(
      "const metelkaFieldOnly = excessCleaning || metelkaResultOpen",
    );
    expect(pageSrc).toContain('data-metelka-result="true"');
    expect(pageSrc).toContain(
      "Отщищено: {metelkaCaught}",
    );
    expect(pageSrc).toContain("if (!metelkaResultOpen) return;\n    setSkyHudClosed(true);");
    expect(pageSrc).toContain('from "@/assets/excess-web.png"');
    expect(cssSrc).not.toContain(".apple-basket-badge");
    expect(cssSrc).not.toMatch(
      /\.game-area--metelka-cleaning\s+\.apple-basket-host\s*\{[^}]*opacity:\s*0/s,
    );
    expect(cssSrc).toContain(
      ".game-area--metelka-cleaning .apple-basket-popup-slot",
    );
    expect(cssSrc).toContain(".game-area--metelka-cleaning .v3-sky-row");
    expect(cssSrc).toContain(".game-area--metelka-cleaning .field-level-badge-stack");
    expect(cssSrc).toContain(".game-area--metelka-cleaning .field-object-capital");
    expect(cssSrc).toContain(".game-area--metelka-cleaning .field-debug-host");
    expect(pageSrc).toContain(
      'excessCleaning ? " game-area--metelka-play"',
    );
    expect(cssSrc).toContain(
      ".game-area.game-area--metelka-play::after",
    );
    expect(cssSrc).toContain("box-shadow: 0 0 0 100vmax #735f52");
    expect(cssSrc).toContain(".game-area.game-area--metelka-play {\n  overflow: hidden;\n}");
  });

  it("CSS keeps apple popup out of basket flow and inside the field", () => {
    expect(cssSrc).toMatch(/\.apple-basket-popup-slot\s*\{[^}]*position:\s*absolute/s);
    expect(cssSrc).toMatch(/\.apple-basket-popup-slot\s*\{[^}]*left:\s*0/s);
    expect(cssSrc).not.toMatch(/\.apple-basket-popup-slot\s*\{[^}]*translateX\(-50%\)/s);
    expect(cssSrc).toMatch(/\.apple-basket-host\s*\{[^}]*display:\s*block/s);
    expect(cssSrc).toMatch(
      /\.apple-popup-label\s*\{[\s\S]*?font-size:\s*var\(--v3-flask-font-size/,
    );
    expect(cssSrc).toMatch(
      /\.field-caption-badge\s*\{[\s\S]*?align-items:\s*center/,
    );
  });

  it("apple reward click leaves like a warehouse reward", () => {
    expect(pageSrc).not.toMatch(/y:\s*90,\s*x:\s*-22/);
    expect(pageSrc).not.toMatch(/y:\s*120,\s*x:\s*0/);
    const appleWindow = pageSrc.slice(
      pageSrc.indexOf("function renderAppleWindowRewardTokens"),
      pageSrc.indexOf("function renderWarehouseRewardTokens"),
    );
    expect(appleWindow).toContain("y: -56");
    expect(appleWindow).not.toContain("appleCollectFlyYRef");
    expect(appleWindow).not.toMatch(/y:\s*72/);
    expect(pageSrc).not.toMatch(/y:\s*72,\s*x:\s*-20/);
  });

  it("CSS hosts basket near ground / left field edge", () => {
    expect(cssSrc).toContain(".apple-basket-host");
    expect(cssSrc).toContain(".apple-basket");
    expect(cssSrc).toContain(".game-area--v3-roots .apple-basket-host");
    expect(cssSrc).toContain("var(--v2-scene-lift)");
    expect(cssSrc).toContain("--field-prop-inset");
    expect(cssSrc).toContain("--field-prop-gap");
    expect(cssSrc).toContain("--field-world-warehouse-x");
    expect(cssSrc).toMatch(
      /\.apple-basket-host\s*\{[^}]*left:\s*calc\(var\(--field-world-warehouse-x\)/s,
    );
    expect(cssSrc).toMatch(
      /\.apple-basket-host\s*\{[^}]*transform:\s*translateX\(-50%\)/s,
    );
    expect(cssSrc).toMatch(/--field-prop-gap:\s*clamp\(/);
    expect(cssSrc).not.toMatch(/\.apple-basket-host\s*\{[^}]*left:\s*0(?:px)?;/s);
  });

  it("basket art opens warehouse and can show a capital counter", () => {
    expect(basketSrc).toContain("data-apple-basket");
    expect(basketSrc).toContain('aria-label="Склад"');
    expect(basketSrc).toContain("WarehouseFieldArt");
    expect(basketSrc).toContain('viewBox="0 0 40 52"');
    expect(basketSrc).toContain('width="40"');
    expect(basketSrc).toContain('height="52"');
    expect(basketSrc).toContain("Garage");
    expect(basketSrc).not.toContain("Windows");
    expect(basketSrc).not.toContain("trolley");
    expect(basketSrc).not.toContain("crate");
    expect(basketSrc).not.toContain("e74c3c");
    expect(basketSrc).not.toContain("f0d56a");
    expect(basketSrc).not.toContain("3ec6d8");
    expect(basketSrc).toContain("d7c9a8");
    expect(basketSrc).toContain("4d6380");
    expect(basketSrc).toContain("7a5130");
    expect(factorySrc).toContain('viewBox="0 0 56 48"');
    expect(cssSrc).toMatch(/\.factory-art\s*\{[\s\S]*?width:\s*52px/);
    expect(cssSrc).toMatch(/\.apple-basket-art\s*\{[\s\S]*?width:\s*36px/);
    expect(cssSrc).toMatch(/\.apple-basket-art\s*\{[\s\S]*?height:\s*46px/);
    expect(cssSrc).toMatch(
      /\.apple-basket-art-wrap::after\s*\{[\s\S]*?content:\s*none/,
    );
    expect(basketSrc).not.toContain("Открыть магазин");
    expect(basketSrc).not.toContain("apple-basket-count");
    const shopOnly = renderToStaticMarkup(createElement(AppleBasket, {}));
    expect(shopOnly).toContain('data-apple-basket="true"');
    expect(shopOnly).not.toContain("data-apple-basket-count");
    expect(shopOnly).not.toContain("data-field-object-capital");
    expect(shopOnly).not.toContain("Склад");
    const withWarehouse = renderToStaticMarkup(
      createElement(AppleBasket, {
        onWarehouseClick: () => {},
        capital: 25_000,
        overlay: createElement("div", { "data-field-anim": "fertilizer" }),
      }),
    );
    expect(withWarehouse).toContain("Склад");
    expect(withWarehouse).toContain('data-field-anim="fertilizer"');
    expect(withWarehouse).toContain("data-field-object-capital");
    expect(withWarehouse).toContain("25");
    expect(pageSrc).toContain("capital={farmCapital.storage}");
    expect(pageSrc).toContain("overlay={null}");
    expect(pageSrc).not.toContain('data-field-anim="fertilizer"');
    expect(pageSrc).not.toContain("field-object-anim-layer--warehouse");
    expect(pageSrc).not.toContain("fertilizer-particle");
    expect(pageSrc).toContain("WAREHOUSE_REWARD_DROP_Y");
    expect(pageSrc).toContain("data-apple-basket-host");
    expect(pageSrc).toContain("data-field-warehouse-gear-gain");
    const coinBranch = pageSrc.slice(
      pageSrc.indexOf(
        "// Income only — apples were already credited on sun claim.",
      ),
      pageSrc.indexOf("function autoCollectRemainingTreeRewards"),
    );
    expect(coinBranch).toContain("claimApplesAndIncome()");
    expect(coinBranch).not.toContain("handleWarehouseGearCollect");
    expect(pageSrc).toContain("field-income-popup--above");
    expect(pageSrc).toContain("formatPlainCredit");
    expect(cssSrc).toContain("field-income-popup--above");
    expect(cssSrc).toContain("#7d8ab7");
    expect(pageSrc).toContain("reward-credit-plain");
    expect(pageSrc).toContain("reward-credit-gear-icon");
    expect(pageSrc).toContain("credit-gear-icon.png");
    expect(pageSrc).toContain("reward-credit-coin-icon");
    expect(pageSrc).toContain("credit-coin-icon.png");
    const incomeFlash = pageSrc.slice(
      pageSrc.indexOf("const coinMark"),
      pageSrc.indexOf('data-field-warehouse-gear-gain="true"'),
    );
    expect(incomeFlash).toContain("reward-credit-coin-icon");
    expect(incomeFlash).toContain("creditCoinArtUrl");
    expect(incomeFlash).toContain("{coinMark}");
    expect(incomeFlash).toContain('incomePopupTone === "stone"');
    const fieldGearGain = pageSrc.slice(
      pageSrc.indexOf('data-field-warehouse-gear-gain="true"'),
      pageSrc.indexOf('data-field-warehouse-gear-gain="true"') + 700,
    );
    expect(fieldGearGain).toContain("reward-credit-gear-icon");
    expect(fieldGearGain).toContain("creditGearArtUrl");
    expect(cssSrc).toContain("img.reward-credit-gear-icon");
    expect(cssSrc).toContain("max-width: 14px");
    expect(cssSrc).toContain("field-income-popup--beside");
    expect(cssSrc).toContain(".reward-credit-plain");
    expect(pageSrc).toContain("warehouse-reward-drop");
    expect(cssSrc).toContain(".warehouse-reward-drop .tree-reward-token");
  });

  it("warehouse activity coin sits on the warehouse roof, not the tree", () => {
    expect(basketSrc).toContain("coin?:");
    expect(basketSrc).toContain("data-apple-basket-coin-slot");
    expect(pageSrc).toContain(
      'setRewardCoinHost(\n      productionKind === "fertilizer"\n        ? "warehouse"\n        : productionKind === "water"\n          ? "factory"\n          : "tree",\n    )',
    );
    expect(pageSrc).toContain('setRewardCoinHost("tree")');
    expect(pageSrc).toContain('rewardCoinHost === "tree"');
    expect(pageSrc).toContain('data-warehouse-reward-coin="true"');
    expect(pageSrc).toContain("warehouseRewardTokenOffset");
    expect(pageSrc).not.toContain("paired: warehouseRewardPaired");
    expect(pageSrc).not.toContain("paired: factoryRewardPaired");
    expect(pageSrc).toContain("paired: true,");
    expect(pageSrc).toContain("const capitalClear = isCoin ? 10 : -10;");
    expect(pageSrc).toContain("const capitalClear = -10;");
    expect(pageSrc).toContain("const capitalClear = 10;");
    expect(pageSrc).toContain("data-tree-reward-slot");
    expect(pageSrc).toContain("coin=");
    expect(cssSrc).toContain(".apple-basket-coin-slot");
    expect(cssSrc).toMatch(
      /\.apple-basket-coin-slot\s*\{[\s\S]*?bottom:\s*2px/,
    );
    const withCoin = renderToStaticMarkup(
      createElement(AppleBasket, {
        onWarehouseClick: () => {},
        coin: createElement("div", { "data-warehouse-reward-coin": "true" }),
      }),
    );
    expect(withCoin).toContain("data-apple-basket-coin-slot");
    expect(withCoin).toContain("data-warehouse-reward-coin");
  });

  it("activity coin and gear rewards use the low-poly art", () => {
    const tokenSrc = readFileSync(
      resolve(root, "components/v2/TreeRewardToken.tsx"),
      "utf8",
    );
    expect(tokenSrc).toContain('data-reward-kind="gear"');
    expect(tokenSrc).toContain("activity-reward-gear.png");
    expect(tokenSrc).toContain("activity-reward-coin.png");
    expect(tokenSrc).toContain("activity-reward-apple.png");
    expect(tokenSrc).toContain('data-reward-kind="apple"');
    expect(tokenSrc).toContain('kind === "coin" && tone !== "stone"');
    const gearBlock =
      tokenSrc.match(/if \(kind === "gear"\) \{[\s\S]*?if \(kind === "coin"\)/)?.[0] ??
      "";
    expect(gearBlock).toContain("<img");
    expect(gearBlock).not.toContain("rgba(255, 248, 236");
    expect(gearBlock).not.toContain("#cdc7bf");
    expect(cssSrc).toContain("coin-collect-idle-pulse-steel");
    expect(cssSrc).toContain("object-fit: contain");
  });

  it("field raster stages share one slot; help modal keeps SVG viewBox", () => {
    expect(basketSrc).toContain("data-warehouse-stage");
    expect(basketSrc).toContain("Stage extras stay inside this box");
    const stage1 = renderToStaticMarkup(
      createElement(AppleBasket, { onWarehouseClick: () => {}, stage: 1 }),
    );
    const stage5 = renderToStaticMarkup(
      createElement(AppleBasket, { onWarehouseClick: () => {}, stage: 5 }),
    );
    expect(stage1).toContain('data-warehouse-stage="1"');
    expect(stage5).toContain('data-warehouse-stage="5"');
    expect(stage1).toContain("warehouse-field-art");
    expect(stage5).toContain("warehouse-field-art");
    expect(stage1).not.toContain('viewBox="0 0 40 52"');
    const help = renderToStaticMarkup(createElement(WarehouseStageArt, { stage: 1 }));
    expect(help).toContain('viewBox="0 0 40 52"');
    expect(cssSrc).toMatch(/\.apple-basket-art\s*\{[\s\S]*?width:\s*36px/);
    expect(cssSrc).toMatch(/\.apple-basket-art\s*\{[\s\S]*?height:\s*46px/);
  });

  it("a collected reward stays on the field and the object window stays shut", () => {
    const appleTimer = pageSrc.slice(
      pageSrc.indexOf("const appleTimer = setTimeout"),
      pageSrc.indexOf("growthTimeoutsRef.current.push(appleTimer)"),
    );
    const coinTimer = pageSrc.slice(
      pageSrc.indexOf("const coinTimer = setTimeout"),
      pageSrc.indexOf("growthTimeoutsRef.current.push(coinTimer)"),
    );
    expect(appleTimer).not.toContain("setSkyHudClosed(false)");
    expect(coinTimer).not.toContain("setSkyHudClosed(false)");
    expect(pageSrc).not.toContain("function measureCollectFlyY");
    expect(pageSrc).toContain("formatFieldCollectCredit");
    expect(pageSrc).toContain("appleFractionalAwardPoints");
    const creditRule = cssSrc.slice(
      cssSrc.indexOf(".game-area .apple-basket-popup-slot.apple-credit-popup-slot"),
      cssSrc.indexOf(".game-area .apple-basket-popup-slot.apple-credit-popup-slot") + 420,
    );
    expect(creditRule).toContain("z-index: 230");
    const coinRule = cssSrc.slice(
      cssSrc.indexOf(
        ".game-area .field-income-popup--ported.reward-credit-plain--coin",
      ),
      cssSrc.indexOf(
        ".game-area .field-income-popup--ported.reward-credit-plain--coin",
      ) + 280,
    );
    expect(coinRule).toContain("z-index: 230");
  });
});
