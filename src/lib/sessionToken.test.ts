import { describe, expect, it } from "vitest";
import {
  createInitialRunState,
  sealRunState,
  unsealRunState,
} from "./sessionToken";

describe("sessionToken", () => {
  it("seals and unseals a valid RunState", () => {
    const state = createInitialRunState();
    const token = sealRunState(state);
    const decoded = unsealRunState(token);
    expect(decoded).toEqual(state);
  });

  it("rejects tampered tokens", () => {
    const state = createInitialRunState();
    const token = sealRunState(state);
    const [payload, sig] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ ...state, turnCount: 0, hintsUsed: 0 }),
      "utf8"
    ).toString("base64url");
    // Flip a byte in payload or use wrong signature
    const altered = `${tamperedPayload.slice(0, -1)}X.${sig}`;
    expect(unsealRunState(altered)).toBeNull();
    expect(unsealRunState(`${payload}.invalid_sig`)).toBeNull();
    expect(unsealRunState("not-a-token")).toBeNull();
  });
});
