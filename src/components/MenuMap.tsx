import type { FlowStep, MenuId } from "@/lib/ussd/types";

export type MenuMapProps = {
  activeMenu: MenuId | null;
  activeStep: FlowStep | null;
  className?: string;
};

type MapNodeId = "main" | "ask" | "learn" | "quiz" | "business" | "entertainment";

const CHILDREN: Array<{ id: Exclude<MapNodeId, "main" | "quiz">; key: string; label: string }> = [
  { id: "ask", key: "1", label: "Ask PhoneBot anything" },
  { id: "learn", key: "2", label: "Learn something" },
  { id: "business", key: "3", label: "Business assistant" },
  { id: "entertainment", key: "4", label: "Entertainment" },
];

/** Which menu-map node the current call is sitting on. */
export function activeMapNode(menu: MenuId | null, step: FlowStep | null): MapNodeId | null {
  if (step === null || step === "idle") return null;
  if (step === "main" || step === "loading") return "main";
  if (step === "ask" || step === "answer") return "ask";
  if (step === "quiz" || step === "quiz-result") return "quiz";
  if (step === "learn") return "learn";
  if (step === "business") return "business";
  if (step === "entertainment") return "entertainment";
  if (menu === "learn") return "learn";
  if (menu === "business") return "business";
  if (menu === "entertainment") return "entertainment";
  if (menu === "main") return "main";
  return null;
}

/** Compact diagram of the USSD tree with the current step highlighted. */
export function MenuMap({ activeMenu, activeStep, className }: MenuMapProps) {
  const active = activeMapNode(activeMenu, activeStep);
  const node = (id: MapNodeId, key: string, label: string) => (
    <div className="map-node" aria-current={active === id ? "step" : undefined}>
      <span className="map-node-key tabular">{key}</span>
      <span className="map-node-label">{label}</span>
    </div>
  );

  return (
    <div className={["menu-map-wrap", className].filter(Boolean).join(" ")} data-testid="menu-map">
      <ol className="menu-map" aria-label="USSD menu map">
        <li>{node("main", "#", "Main menu")}</li>
        {CHILDREN.map((child) => (
          <li key={child.id}>
            {node(child.id, child.key, child.label)}
            {child.id === "learn" ? (
              <div className="map-child">{node("quiz", "1", "Short quiz")}</div>
            ) : null}
          </li>
        ))}
      </ol>
      <p className="map-note">Dial the code to open the main menu. 9 returns to it; 0 exits.</p>
    </div>
  );
}
