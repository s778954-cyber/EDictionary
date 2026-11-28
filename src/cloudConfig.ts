// 雲端單字本（Supabase）的連線設定。
// 這兩個值本來就是公開的（會跟著網站給所有人看），所以直接寫在這裡，部署時不用另外設定。
// 安全靠資料庫的 RLS：公開金鑰只能「讀」words，不能新增、修改、刪除。
// ⚠️ 只能放 publishable / anon 公開金鑰，絕對不要放 secret / service_role 金鑰。
// 若在 Vercel 或 .env.local 設了 VITE_SUPABASE_URL、VITE_SUPABASE_ANON_KEY，會優先用那邊的值。
export const SUPABASE_URL = 'https://rezygeemlmoeswrczict.supabase.co'
export const SUPABASE_PUBLIC_KEY = 'sb_publishable_EP63nY7ES5kOdZ65LTsmRw_bHe_vZAz'
