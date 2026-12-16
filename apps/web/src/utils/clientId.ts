// 客户端匿名 ID：营销归因和风控接口需要的业务参数，用 localStorage 持久化
const KEY = 'lp_client_id'

export function getClientId(): string {
  let id = localStorage.getItem(KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(KEY, id)
  }
  return id
}
