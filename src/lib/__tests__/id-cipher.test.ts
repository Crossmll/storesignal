import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  decodeId,
  decodeQueryIds,
  encodeId,
  encodeIds,
  readRouteId,
  tokenizeLink,
} from "@/lib/id-cipher";

// The fixed key and tokens of Django's core/tests.py: both sides must make
// exactly these tokens.
const UUID = "3f2b8c1e-6a4d-4f7e-9b0a-1c2d3e4f5a6b";
const TOKENS: [number | string, string][] = [
  [7, "GhMNmJuZwz0Y"],
  [154, "8NYjBYUWIfVsTvc"],
  [9007199254740991, "yTXCz1Jki8D4M2bfPaWjcyZYn0q_EgFR"],
  [UUID, "jrHWysgvS0CIgeRRNFXmXYwjuMZUHtytvmDtrqNIRHnsQfSQLRO5JSLdeHE"],
];
const token = (id: number | string) =>
  TOKENS.find(([value]) => value === id)![1];

beforeAll(() => {
  vi.stubEnv("ID_CIPHER_KEY", "test-id-cipher-key");
});

afterAll(() => {
  vi.unstubAllEnvs();
});

describe("id-cipher tokens", () => {
  it.each(TOKENS)("encodes %s as Django does, and back", (id, expected) => {
    expect(encodeId(id)).toBe(expected);
    expect(decodeId(expected)).toBe(String(id));
    expect(readRouteId(expected)).toBe(expected);
  });

  it("rejects a value that is not a token", () => {
    expect(readRouteId("154")).toBeNull();
    expect(readRouteId(token(154).slice(0, -1))).toBeNull();
  });
});

describe("tokenizeLink", () => {
  it("puts tokens in an old link with plain IDs", () => {
    const link = tokenizeLink(
      new URL("https://app.example.com/helpdesk/154?ticket=7&page=2"),
    );
    expect(link?.href).toBe(
      `https://app.example.com/helpdesk/${token(154)}?ticket=${token(7)}&page=2`,
    );
  });

  it("leaves a link that already has tokens", () => {
    const url = new URL(`https://app.example.com/support?chat=${token(UUID)}`);
    expect(tokenizeLink(url)).toBeNull();
  });
});

describe("decodeQueryIds", () => {
  it("decodes whole values and comma lists of tokens only", () => {
    const link = `See https://app.example.com/helpdesk/${token(7)}`;
    const query = {
      ids: `${token(7)},${token(UUID)}`,
      q: link,
      x: [`7,${token(7)}`],
    };
    decodeQueryIds(query);
    expect(query).toEqual({ ids: `7,${UUID}`, q: link, x: [`7,${token(7)}`] });
  });
});

describe("encodeIds", () => {
  it("encodes IDs, not Shopify IDs sent as text or saved messages", () => {
    const body = {
      id: 7,
      thread_id: UUID,
      tag_ids: [7, 154],
      store: { id: 7 },
      external_id: "154",
      json_content: { order_id: 154 },
      name: "Café",
    };
    expect(encodeIds(body)).toEqual({
      ...body,
      id: token(7),
      thread_id: token(UUID),
      tag_ids: [token(7), token(154)],
      store: { id: token(7) },
    });
  });
});
