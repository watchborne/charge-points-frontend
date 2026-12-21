import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { loaded } = vi.hoisted(() => ({ loaded: new Set<string>() }));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
}));

vi.mock("../../../app/charge-points/components/StatusHistoryPanel", () => ({
  StatusHistoryPanel: () => <div>status history</div>,
}));

vi.mock("../../../app/charge-points/components/AlertsPanel", () => ({
  AlertsPanel: () => <div>alerts</div>,
}));

vi.mock("../../../app/charge-points/components/ChargePointConsumptionPanel", () => {
  loaded.add("ChargePointConsumptionPanel");
  return { ChargePointConsumptionPanel: () => null };
});

vi.mock("../../../app/charge-points/components/ChargingSessionsPanel", () => {
  loaded.add("ChargingSessionsPanel");
  return { ChargingSessionsPanel: () => null };
});

vi.mock("../../../app/charge-points/components/SessionConsumptionChart", () => {
  loaded.add("SessionConsumptionChart");
  return { SessionConsumptionChart: () => null };
});

import { ChargePointPreviewTabs } from "../ChargePointPreviewTabs";

afterEach(cleanup);

describe("ChargePointPreviewTabs", () => {
  // The preview sits on marketing pages: a static import of a chart panel would
  // put recharts back into their initial bundle.
  it("SHOULD import no chart panel WHEN it renders its default tab", () => {
    render(<ChargePointPreviewTabs />);

    expect(screen.getByText("status history")).toBeTruthy();
    expect([...loaded]).toEqual([]);
  });
});
