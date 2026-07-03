import { retry } from "../../utils/retry";

export async function sendTelegramMessage(token: string, chatId: string | number, text: string): Promise<void> {
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  await retry(async () => {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true
      })
    });
    if (!response.ok) throw new Error(`Telegram sendMessage ${response.status}: ${await response.text()}`);
  });
}
