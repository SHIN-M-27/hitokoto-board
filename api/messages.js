import { neon } from "@neondatabase/serverless";

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers });
}

export default {
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "POST") {
      return json(
        { error: "許可されていないメソッドです。" },
        405,
        { Allow: "GET, POST" }
      );
    }

    if (!process.env.DATABASE_URL) {
      return json({ error: "データベースが設定されていません。" }, 500);
    }

    try {
      const sql = neon(process.env.DATABASE_URL);

      if (request.method === "GET") {
        const messages = await sql`
          SELECT id, nickname, body, created_at
          FROM messages
          ORDER BY created_at DESC, id DESC
          LIMIT 50
        `;
        return json(messages);
      }

      const payload = await request.json().catch(() => null);
      if (
        !payload ||
        typeof payload.nickname !== "string" ||
        typeof payload.body !== "string"
      ) {
        return json({ error: "nicknameとbodyをJSONの文字列で指定してください。" }, 400);
      }

      const nickname = payload.nickname.trim();
      const body = payload.body.trim();

      if (
        nickname.length < 1 || nickname.length > 20 ||
        body.length < 1 || body.length > 140
      ) {
        return json(
          { error: "ニックネームは1〜20文字、ひとことは1〜140文字で入力してください。" },
          400
        );
      }

      const rows = await sql`
        INSERT INTO messages (nickname, body)
        VALUES (${nickname}, ${body})
        RETURNING id, nickname, body, created_at
      `;

      return json(rows[0], 201);
    } catch (error) {
      console.error("messages API error:", error);
      return json({ error: "サーバーでエラーが発生しました。" }, 500);
    }
  }
};