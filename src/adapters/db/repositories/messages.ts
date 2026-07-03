export interface SourceMessageRow {
  id: number;
  chat_id: number;
  telegram_message_id: number;
  raw_text: string;
  raw_json: string;
  posted_at: string;
}

export class MessageRepository {
  constructor(private readonly db: D1Database) {}

  async upsertChat(input: { telegramChatId: string; title?: string; type: string }): Promise<number> {
    await this.db.prepare(
      "INSERT OR IGNORE INTO chats(telegram_chat_id, title, type) VALUES(?, ?, ?)"
    ).bind(input.telegramChatId, input.title ?? null, input.type).run();
    await this.db.prepare("UPDATE chats SET title = COALESCE(?, title), type = ? WHERE telegram_chat_id = ?")
      .bind(input.title ?? null, input.type, input.telegramChatId).run();
    const row = await this.db.prepare("SELECT id FROM chats WHERE telegram_chat_id = ?").bind(input.telegramChatId).first<{ id: number }>();
    if (!row) throw new Error("Failed to upsert chat");
    return row.id;
  }

  async insertSourceMessage(input: { chatId: number; telegramMessageId: number; rawText: string; rawJson: string; postedAt: string }): Promise<{ row?: SourceMessageRow; duplicate: boolean }> {
    const result = await this.db.prepare(
      `INSERT OR IGNORE INTO source_messages(chat_id, telegram_message_id, raw_text, raw_json, posted_at)
       VALUES(?, ?, ?, ?, ?)`
    ).bind(input.chatId, input.telegramMessageId, input.rawText, input.rawJson, input.postedAt).run();
    const row = await this.db.prepare("SELECT * FROM source_messages WHERE chat_id = ? AND telegram_message_id = ?")
      .bind(input.chatId, input.telegramMessageId)
      .first<SourceMessageRow>();
    return { row: row ?? undefined, duplicate: result.meta.changes === 0 };
  }
}
