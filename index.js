export default {
  async fetch(request, env, ctx) {
    if (request.method !== "POST") {
      return new Response("ok", { status: 200 });
    }

    const secretHeader = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (env.WEBHOOK_SECRET && secretHeader !== env.WEBHOOK_SECRET) {
      return new Response("unauthorized", { status: 401 });
    }

    let update;
    try {
      update = await request.json();
    } catch (e) {
      console.log("JSON parse failed:", e.message);
      return new Response("bad request", { status: 400 });
    }

    console.log("Received update:", JSON.stringify(update));

    await handleUpdate(update, env);

    return new Response("ok", { status: 200 });
  },
};

async function handleUpdate(update, env) {
  const msg = update.message || update.channel_post;
  if (!msg) {
    console.log("No message field in update, skipping");
    return;
  }

  const chatId = String(msg.chat && msg.chat.id);
  console.log("Message chat id:", chatId, "| Configured SOURCE_CHAT_ID:", env.SOURCE_CHAT_ID);

  if (chatId !== String(env.SOURCE_CHAT_ID)) {
    console.log("Chat id mismatch, skipping forward");
    return;
  }

  console.log("Chat id matched, forwarding...");
  await copyMessage(env, msg);
}

async function copyMessage(env, msg) {
  const url = `https://api.telegram.org/bot${env.TG_BOT_TOKEN}/copyMessage`;
  const resp = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: env.DEST_CHAT_ID,
      from_chat_id: msg.chat.id,
      message_id: msg.message_id,
    }),
  });

  const result = await resp.text();
  console.log("copyMessage result:", resp.status, result);

  if (!resp.ok) {
    const text = msg.text || msg.caption || "[非文本消息，无法复制]";
    const resp2 = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: env.DEST_CHAT_ID,
        text: text,
      }),
    });
    const result2 = await resp2.text();
    console.log("sendMessage fallback result:", resp2.status, result2);
  }
}
