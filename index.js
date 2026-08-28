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
      return new Response("bad request", { status: 400 });
    }

    ctx.waitUntil(handleUpdate(update, env));

    return new Response("ok", { status: 200 });
  },
};

async function handleUpdate(update, env) {
  const msg = update.message || update.channel_post;
  if (!msg) return;

  const chatId = String(msg.chat && msg.chat.id);
  if (chatId !== String(env.SOURCE_CHAT_ID)) return;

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

  if (!resp.ok) {
    const text = msg.text || msg.caption || "[非文本消息，无法复制]";
    await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: env.DEST_CHAT_ID,
        text: text,
      }),
    });
  }
}

