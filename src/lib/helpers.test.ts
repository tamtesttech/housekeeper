import { describe, expect, it } from "vitest";
import { generateInviteToken, hashInviteToken, isWellFormedInviteToken } from "./invite-token";
import { safeNextPath } from "./safe-redirect";
import { userMessage } from "./errors";

describe("invite tokens", () => {
  it("are random, well formed and hash to 64 hex chars", () => {
    const a = generateInviteToken();
    const b = generateInviteToken();
    expect(a).not.toBe(b);
    expect(isWellFormedInviteToken(a)).toBe(true);
    expect(hashInviteToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashInviteToken(a)).toBe(hashInviteToken(a));
  });

  it("rejects malformed tokens", () => {
    expect(isWellFormedInviteToken("abc")).toBe(false);
    expect(isWellFormedInviteToken("../" + "a".repeat(40))).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("allows local paths", () => {
    expect(safeNextPath("/invite/abc")).toBe("/invite/abc");
  });
  it("blocks other sites and junk", () => {
    for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "evil", "", null, "/x\r\nSet-Cookie: a"]) {
      expect(safeNextPath(bad)).toBe("/today");
    }
  });
});

describe("userMessage", () => {
  it("shows our own database messages", () => {
    expect(userMessage({ code: "HK409", message: "You already belong to a household." })).toBe(
      "You already belong to a household.",
    );
  });
  it("hides unexpected errors", () => {
    expect(userMessage({ code: "42501", message: "permission denied for table x" })).toBe(
      "Something went wrong. Please try again.",
    );
    expect(userMessage(null)).toBe("Something went wrong. Please try again.");
  });
});
