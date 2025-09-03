export async function testSqlConnection(config) {
  if (!window.electronAPI?.testSqlConnection) {
    return { success: false, error: "Electron API mevcut değil" };
  }
  return await window.electronAPI.testSqlConnection({
    host: config.host,
    port: Number(config.port),
    database: config.database,
    schema: config.schema,
    username: config.username,
    password: config.password,
    dbType: config.type || "server",
  });
}
