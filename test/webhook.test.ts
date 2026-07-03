import { describe, expect, it } from "vitest";
import { TelegramUpdateSchema } from "../src/domain/valueObjects";

describe("Telegram webhook schema", () => {
  it("accepts channel_post updates", () => {
    const parsed = TelegramUpdateSchema.safeParse({
      update_id: 1,
      channel_post: {
        message_id: 10,
        text: "hello",
        chat: { id: -100, type: "channel" }
      }
    });
    expect(parsed.success).toBe(true);
  });
});
