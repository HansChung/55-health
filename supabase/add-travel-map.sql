-- ────────────────────────────────────────────────
-- 旅遊地圖（去過的縣市足跡）：長輩自己點的記號
-- 去過的縣市＝這張表（自己點的）＋從出遊影片的地點、口白和研學團找到的（每次打開時算，不存）
-- visited = true：我去過；false：我沒去過（把影片找錯的關掉）。沒有這一列＝照自動找到的
-- 只由伺服器（service role）讀寫：沒有任何給 client 的 policy
-- 在 Supabase Dashboard → SQL Editor 執行（可重複執行）。沒跑：地圖照樣看得到影片找到的縣市，只是不能自己點
-- ────────────────────────────────────────────────

create table if not exists travel_map_marks (
  user_id uuid not null references auth.users on delete cascade,
  -- 中央氣象署的縣市名稱（一律「臺」），跟程式裡的 TAIWAN_COUNTIES 一樣
  county text not null check (county in (
    '臺北市', '新北市', '基隆市', '桃園市', '新竹市', '新竹縣', '苗栗縣', '臺中市',
    '彰化縣', '南投縣', '雲林縣', '嘉義市', '嘉義縣', '臺南市', '高雄市', '屏東縣',
    '宜蘭縣', '花蓮縣', '臺東縣', '澎湖縣', '金門縣', '連江縣'
  )),
  visited boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, county)
);

alter table travel_map_marks enable row level security;
grant all on travel_map_marks to service_role;
