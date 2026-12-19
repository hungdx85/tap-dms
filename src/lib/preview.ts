export const roles = { admin: "Quản trị", manager: "Quản lý", sales: "Kinh doanh" };
export type Role = keyof typeof roles;
export type Account = { id: string; role: Role; email: string; name: string };
export type Preview = Account & { accounts: Account[]; version: string };

export function canVisit(path: string, role: Role) {
  if (path === "/cai-dat") return role === "admin";
  if (path === "/bao-cao") return role !== "sales";
  return true;
}
