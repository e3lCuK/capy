/** Faceted cobweb for Metelka cleaning. Special income webs use the red twin. */
import webArtUrl from "@/assets/excess-web.webp";
import webSpecialArtUrl from "@/assets/excess-web-special.webp";

export default function ExcessWebIcon({
  size = 42,
  className,
  variant = "regular",
}: {
  size?: number;
  className?: string;
  /** Special red income web vs ordinary Skill/XP webs. */
  variant?: "regular" | "special";
}) {
  const special = variant === "special";
  return (
    <img
      className={["excess-cleaning-web-art", className].filter(Boolean).join(" ")}
      src={special ? webSpecialArtUrl : webArtUrl}
      width={size}
      height={size}
      alt=""
      draggable={false}
      aria-hidden="true"
      data-excess-web-icon="true"
      data-excess-web-variant={variant}
    />
  );
}
