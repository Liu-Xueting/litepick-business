import { createConnection } from 'mysql2/promise'

// 启动时确保目标数据库存在（避免手动建库）
export async function ensureDatabase(options: {
  host: string
  port: number
  username: string
  password: string
  database: string
}): Promise<void> {
  const conn = await createConnection({
    host: options.host,
    port: options.port,
    user: options.username,
    password: options.password,
  })
  try {
    const safeName = options.database.replace(/[^a-zA-Z0-9_]/g, '')
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${safeName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`
    )
  } finally {
    await conn.end()
  }
}
