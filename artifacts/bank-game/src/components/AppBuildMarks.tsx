import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { APP_GIT_SHA, APP_VERSION } from "@/lib/engine";

/**
 * Version and build labels. One instance for every screen, pinned to the
 * shared stage box. On the play field they sit in that field's stacking
 * context, under debug and modals, and above Max while he is showing.
 * During the boot overlay they follow the same box from above the fade.
 */
export default function AppBuildMarks() {
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const node = document.createElement("div");
    node.setAttribute("data-app-build-marks", "true");
    node.className = "app-build-marks app-build-marks--viewport";
    document.body.appendChild(node);
    setHost(node);

    const clearPin = () => {
      node.classList.remove("app-build-marks--pinned");
      node.style.left = "";
      node.style.top = "";
      node.style.width = "";
      node.style.height = "";
    };

    const pinTo = (stage: HTMLElement) => {
      const rect = stage.getBoundingClientRect();
      if (node.parentElement !== document.body) document.body.appendChild(node);
      node.classList.remove("app-build-marks--field", "app-build-marks--viewport");
      node.classList.add("app-build-marks--pinned");
      node.style.left = `${rect.left}px`;
      node.style.top = `${rect.top}px`;
      node.style.width = `${rect.width}px`;
      node.style.height = `${rect.height}px`;
    };

    const mountIn = (parent: HTMLElement) => {
      clearPin();
      if (node.parentElement !== parent) parent.appendChild(node);
      node.classList.remove("app-build-marks--viewport", "app-build-marks--pinned");
      node.classList.add("app-build-marks--field");
    };

    const sync = () => {
      const overlay = document.querySelector(".kapitsa-boot-overlay");
      if (overlay) {
        const stage = overlay.querySelector(".kapitsa-stage");
        if (stage instanceof HTMLElement && stage.getBoundingClientRect().width > 0) {
          pinTo(stage);
          return;
        }
      }
      const field = document.querySelector(".game-area");
      if (field instanceof HTMLElement) {
        mountIn(field);
        return;
      }
      const stage = document.querySelector(".kapitsa-stage");
      if (stage instanceof HTMLElement && stage.getBoundingClientRect().width > 0) {
        pinTo(stage);
        return;
      }
      clearPin();
      if (node.parentElement !== document.body) document.body.appendChild(node);
      node.classList.remove("app-build-marks--field", "app-build-marks--pinned");
      node.classList.add("app-build-marks--viewport");
    };

    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    const resize = new ResizeObserver(sync);
    resize.observe(document.documentElement);
    window.addEventListener("resize", sync);
    return () => {
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener("resize", sync);
      node.remove();
      setHost(null);
    };
  }, []);

  if (!host) return null;

  return createPortal(
    <>
      <span className="game-beta-floating game-beta-floating--left">{APP_VERSION}</span>
      <span
        className="game-beta-floating game-beta-floating--right"
        title={`Коммит ${APP_GIT_SHA}`}
      >
        {APP_GIT_SHA}
      </span>
    </>,
    host,
  );
}
