// 排名面板：每日挑戰（固定種子同條件、伺服器結算、一人一天一次）、
// 同夜數分組榜、收藏榜、口碑榜分開計，另含成就牆與分享戰績圖。
// 正式帳號上榜；訪客可試玩每日挑戰（不上榜不領獎）並看榜。
// 另含每月賽季長期目標（本月累計利潤階梯獎勵）。

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, CalendarDays, Check, Coins, Crown, Flame, Ghost,
  Heart, Lock, Medal, Minus, Plus, Share2, Star, Swords, Trophy, Users,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { sfx } from "./sfx";
import { shareStatsCard } from "./shareCard";

type Boards = ApiResponse<typeof api, "getLeaderboards">;
type Board = Boards["boards"]["challenge"];
type Focus = "quality" | "speed" | "balanced";

import { formatNumber } from "./format";
const fmt = formatNumber;
const FOCUS_LABEL: Record<string, string> = {
  quality: "顧品質", speed: "衝速度", balanced: "均衡",
};

export type RankingState = {
  stallName: string;
  nightCount: number;
  reputation: number;
  totalCustomers: number;
  totalProfit: number;
  bestProfit: number;
  bestProfitStreak: number;
  totalTips: number;
  streak: number;
  stallLevel: number;
  menuCount: number;
  staffCount: number;
  cardsCollected: number;
  regulars: number;
};

function BoardList({ board, unit, emptyText }: {
  board: Board; unit: string; emptyText: string;
}) {
  if (board.rows.length === 0) {
    return (
      <p className="pixel-panel bg-[var(--bg-deep)] px-3 py-4 text-center text-sm font-bold text-[var(--dim)]">
        {emptyText}
      </p>
    );
  }
  const medalColor = ["#e3c98f", "#cfd3da", "#d9a06a"];
  return (
    <ol className="space-y-1.5" aria-label="排名列表">
      {board.rows.map((r) => (
        <li
          key={`${r.rank}-${r.username}`}
          className={`pixel-chip flex items-center gap-2 px-2.5 py-2 ${
            r.isMe ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)]"}`}
          aria-label={`第 ${r.rank} 名 ${r.stallName}，${fmt(r.value)} ${unit}${r.isMe ? "，這是你" : ""}`}
        >
          <span className="flex w-8 shrink-0 items-center justify-center">
            {r.rank <= 3
              ? <Medal size={22} style={{ color: r.isMe ? "#7a5a1e" : medalColor[r.rank - 1] }} aria-hidden="true" />
              : <span className="text-[15px] font-black tabular-nums">{r.rank}</span>}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-black leading-tight">
              {r.stallName}
              {r.isMe && <span className="ml-1.5 text-[11px] font-black">（你）</span>}
            </span>
            <span className={`block truncate text-[11px] font-bold leading-tight ${r.isMe ? "opacity-75" : "text-[var(--dim)]"}`}>
              @{r.username}・{r.sub}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="block text-[16px] font-black tabular-nums leading-tight">{fmt(r.value)}</span>
            <span className={`block text-[10px] font-bold leading-tight ${r.isMe ? "opacity-75" : "text-[var(--dim)]"}`}>{unit}</span>
          </span>
        </li>
      ))}
      {board.myRank !== null && board.myRank > board.rows.length && (
        <li className="px-2 pt-1 text-center text-[13px] font-black text-[var(--accent)]">
          你目前第 {board.myRank} 名（共 {board.totalPlayers} 位玩家）
        </li>
      )}
    </ol>
  );
}

function Stepper({ label, value, min, max, step, unit, onChange }: {
  label: string; value: number; min: number; max: number; step: number;
  unit: string; onChange: (v: number) => void;
}) {
  const btn = "pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)] disabled:opacity-35 sm:h-9 sm:w-9";
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm font-black">{label}</span>
      <span className="flex items-center gap-1.5">
        <button type="button" className={btn} disabled={value <= min}
          aria-label={`${label}減少 ${step}${unit}`}
          onClick={() => onChange(Math.max(min, value - step))}>
          <Minus size={17} aria-hidden="true" />
        </button>
        <span className="w-[86px] text-center text-[16px] font-black tabular-nums" aria-label={`${label} ${value}${unit}`}>
          {value > 0 && unit === "%" ? "+" : ""}{value}{unit}
        </span>
        <button type="button" className={btn} disabled={value >= max}
          aria-label={`${label}增加 ${step}${unit}`}
          onClick={() => onChange(Math.min(max, value + step))}>
          <Plus size={17} aria-hidden="true" />
        </button>
      </span>
    </div>
  );
}

type Achievement = {
  icon: typeof Trophy; title: string; desc: string;
  current: number; target: number; unit: string;
};
function achievementsOf(s: RankingState, challengePlays: number, cardsTotal: number): Achievement[] {
  const cards = s.cardsCollected;
  return [
    { icon: Users, title: "人氣攤主", desc: "累計接待 100 位客人", current: s.totalCustomers, target: 100, unit: "位" },
    { icon: Users, title: "夜市紅人", desc: "累計接待 500 位客人", current: s.totalCustomers, target: 500, unit: "位" },
    { icon: Crown, title: "傳奇攤位", desc: "累計接待 2,000 位客人", current: s.totalCustomers, target: 2000, unit: "位" },
    { icon: BookOpen, title: "客人收藏家", desc: "收集 10 張客人卡", current: cards, target: 10, unit: "張" },
    { icon: BookOpen, title: "收藏大師", desc: "收集 25 張客人卡", current: cards, target: 25, unit: "張" },
    { icon: Award, title: "全圖鑑", desc: `收集全部 ${cardsTotal} 張客人卡（含神秘客）`, current: cards, target: cardsTotal, unit: "張" },
    { icon: Heart, title: "熟客滿座", desc: "養出 5 位熟客（接待 5 次以上）", current: s.regulars, target: 5, unit: "位" },
    { icon: Star, title: "口碑發酵", desc: "口碑達到 50", current: s.reputation, target: 50, unit: "" },
    { icon: Star, title: "五星名店", desc: "口碑達到 90", current: s.reputation, target: 90, unit: "" },
    { icon: Flame, title: "連續獲利", desc: "連續 3 晚獲利", current: s.bestProfitStreak, target: 3, unit: "晚" },
    { icon: Flame, title: "氣勢如虹", desc: "連續 7 晚獲利", current: s.bestProfitStreak, target: 7, unit: "晚" },
    { icon: Coins, title: "單晚爆賺", desc: "單晚利潤突破 1,000 元", current: s.bestProfit, target: 1000, unit: "元" },
    { icon: Coins, title: "小費達人", desc: "累計收到 500 元熟客小費", current: s.totalTips, target: 500, unit: "元" },
    { icon: Swords, title: "挑戰者", desc: "完成 1 次每日挑戰", current: challengePlays, target: 1, unit: "次" },
    { icon: Swords, title: "挑戰常客", desc: "完成 7 次每日挑戰", current: challengePlays, target: 7, unit: "次" },
    { icon: CalendarDays, title: "風雨無阻", desc: "連續登入 7 天", current: s.streak, target: 7, unit: "天" },
    { icon: Trophy, title: "擴建有成", desc: "攤位升到 Lv.3 夜市名店", current: s.stallLevel, target: 3, unit: "級" },
  ];
}

export function RankingPanel(props: {
  auth: { accountId: string; token: string };
  today: string;
  isGuest: boolean;
  state: RankingState;
  levelName: string;
  cardsTotal: number;
  onConvert: () => void;
  setToast: (msg: string) => void;
  season: {
    key: string; profit: number; nights: number; claimed: number[];
    tiers: { profit: number; rewardMoney: number; rewardRep: number }[];
  };
  onSeasonChanged: () => void;
}) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"challenge" | "cohort" | "collection" | "reputation" | "weekly" | "achievements">("challenge");
  const [prep, setPrep] = useState(50);
  const [pricePct, setPricePct] = useState(0);
  const [focus, setFocus] = useState<Focus>("balanced");
  const [confirmPlay, setConfirmPlay] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [trialResult, setTrialResult] = useState<{
    score: number; served: number; rank: number;
  } | null>(null);
  const claimSeason = useMutation({
    mutationFn: (tier: number) => api.claimSeasonTier({
      ...props.auth, today: props.today, tier,
    }),
    onSuccess: (res) => {
      props.setToast(res.message);
      if (res.ok) props.onSeasonChanged();
    },
    onError: () => props.setToast("領取賽季獎勵失敗，請再試一次"),
  });

  const boards = useQuery({
    queryKey: ["leaderboards", props.today, props.auth.accountId],
    queryFn: () => api.getLeaderboards({ ...props.auth, today: props.today }),
  });
  const play = useMutation({
    mutationFn: () => api.playChallenge({
      ...props.auth, today: props.today, prep, pricePct, focus,
    }),
    onSuccess: (res) => {
      sfx.settle(res.score);
      if (res.trial) {
        setTrialResult({ score: res.score, served: res.served, rank: res.rank });
        props.setToast(
          `試玩完成！利潤 ${fmt(res.score)} 元，若上榜約第 ${res.rank} 名——轉正式帳號正式挑戰`);
      } else {
        props.setToast(
          `挑戰完成！利潤 ${fmt(res.score)} 元，目前第 ${res.rank} 名，參賽獎勵 +${res.reward} 元`);
      }
      void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
      void queryClient.invalidateQueries({ queryKey: ["game"] });
    },
    onError: (e) => {
      setConfirmPlay(false);
      props.setToast(e instanceof Error ? e.message : "挑戰失敗，請再試一次");
      void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
    },
  });

  const data = boards.data;
  const s = props.state;
  const achievements = achievementsOf(s, data?.myStats.challengePlays ?? 0, props.cardsTotal);
  const doneCount = achievements.filter((a) => a.current >= a.target).length;

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const result = await shareStatsCard({
        stallName: s.stallName,
        levelName: `Lv.${s.stallLevel} ${props.levelName}`,
        night: s.nightCount + 1,
        reputation: s.reputation,
        totalCustomers: s.totalCustomers,
        totalProfit: s.totalProfit,
        bestProfit: s.bestProfit,
        cardsCollected: s.cardsCollected,
        cardsTotal: props.cardsTotal,
        challengeBest: data?.myStats.challengeBest ?? null,
      });
      if (result === "downloaded") props.setToast("戰績圖已下載，分享給朋友看看吧");
      else if (result === "shared") props.setToast("戰績圖分享出去了");
    } catch {
      props.setToast("戰績圖產生失敗，請再試一次");
    } finally {
      setSharing(false);
    }
  };

  const tabs = [
    { id: "challenge", label: "每日挑戰", icon: Swords },
    { id: "cohort", label: "同組排名", icon: Users },
    { id: "collection", label: "收藏榜", icon: BookOpen },
    { id: "reputation", label: "口碑榜", icon: Star },
    { id: "weekly", label: "本週榜", icon: Flame },
    { id: "achievements", label: "成就牆", icon: Award },
  ] as const;

  const season = props.season;
  const nextTier = season.tiers.findIndex((t, i) =>
    !season.claimed.includes(i) && season.profit < t.profit);
  return (
    <section aria-label="排名與成就">
      <div className="pixel-panel mb-2.5 bg-[var(--bg-deep)] px-3 py-2.5" aria-label="本月賽季目標">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-black">
          <Flame size={17} className="text-[#e08a6a]" aria-hidden="true" />
          {season.key} 賽季
          <span className="text-[13px] font-bold tabular-nums text-[var(--dim)]">
            本月利潤 {fmt(season.profit)} 元・{season.nights} 晚
            {nextTier >= 0 && season.tiers[nextTier]
              ? `・下一階還差 ${fmt(season.tiers[nextTier]!.profit - season.profit)} 元`
              : "・階梯全達標"}
          </span>
        </p>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {season.tiers.map((t, i) => {
            const claimed = season.claimed.includes(i);
            const reached = season.profit >= t.profit;
            return (
              <button
                key={t.profit}
                type="button"
                disabled={!reached || claimed || claimSeason.isPending}
                onClick={() => claimSeason.mutate(i)}
                aria-label={claimed
                  ? `賽季利潤 ${fmt(t.profit)} 元階梯已領取`
                  : reached
                    ? `領取賽季獎勵：利潤達 ${fmt(t.profit)} 元，獎勵 ${t.rewardMoney} 元與口碑 ${t.rewardRep}`
                    : `賽季階梯：本月利潤達 ${fmt(t.profit)} 元可領 ${t.rewardMoney} 元`}
                className={`pixel-btn px-1 py-1.5 text-center text-[11px] font-black leading-tight tabular-nums disabled:opacity-45 ${
                  reached && !claimed
                    ? "anim-tactic-ready bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--surface)] text-[var(--dim)]"}`}
              >
                {claimed ? "已領" : reached ? "領獎" : `${fmt(t.profit)}`}
                <span className="block text-[10px] font-bold">+{fmt(t.rewardMoney)}元</span>
              </button>
            );
          })}
        </div>
        <p className="mt-1 text-[11px] font-bold text-[var(--dim)]">
          每月重置的長期目標，攤位滿級後繼續衝賽季階梯。
        </p>
      </div>
      <div className="mb-2.5 grid grid-cols-6 gap-1" role="tablist" aria-label="排行榜分類">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-label={label}
            onClick={() => setTab(id)}
            className={`pixel-btn flex min-h-[46px] flex-col items-center justify-center gap-0.5 px-0.5 py-1.5 text-[11px] font-black leading-tight sm:min-h-0 sm:flex-row sm:gap-1 sm:text-[13px] ${
              tab === id ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)]"}`}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {boards.isPending && (
        <p className="py-8 text-center font-black text-[var(--dim)]" role="status">排行榜載入中…</p>
      )}
      {boards.error && (
        <div className="pixel-panel bg-[var(--bg-deep)] px-3 py-4 text-center">
          <p className="font-black">排行榜載入失敗</p>
          <button type="button" onClick={() => void boards.refetch()}
            className="pixel-btn mt-2 bg-[var(--accent)] px-4 py-2 font-black text-[var(--on-accent)]">
            重新載入
          </button>
        </div>
      )}

      {data && tab === "challenge" && (
        <div className="space-y-2.5">
          <div className="pixel-panel bg-[var(--bg-deep)] px-3 py-2.5">
            <p className="flex items-center gap-1.5 font-black">
              <CalendarDays size={17} className="text-[var(--accent)]" aria-hidden="true" />
              今日挑戰（{data.challenge.date}）：{data.challenge.eventTitle}
            </p>
            <p className="mt-1 text-[13px] font-bold leading-snug text-[var(--dim)]">
              {data.challenge.eventDesc}
            </p>
            <p className="mt-1.5 text-[13px] font-bold leading-snug">
              所有人同一組條件：{data.challenge.demandHint}・菜單固定
              {data.challenge.menuNames.join("、")}，比誰的決策賺最多。
              完成挑戰領參賽獎勵 {data.challenge.reward} 元，一天一次。
            </p>
            {data.challenge.yesterdayChampion && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-black text-[var(--accent)]">
                <Crown size={15} aria-hidden="true" />
                昨日冠軍「{data.challenge.yesterdayChampion.stallName}」
                利潤 {fmt(data.challenge.yesterdayChampion.score)} 元
              </p>
            )}
          </div>

          {props.isGuest && data.challenge.trialDoneToday && !trialResult ? (
            <div className="pixel-panel bg-[var(--bg-deep)] px-3 py-3 text-center">
              <p className="flex items-center justify-center gap-1.5 font-black">
                <Ghost size={18} className="text-[var(--mint)]" aria-hidden="true" />
                今天試玩過了
              </p>
              <p className="mt-1 text-[13px] font-bold leading-snug text-[var(--dim)]">
                轉成正式帳號就能正式挑戰上榜並領參賽獎勵，現在的進度會完整保留。
              </p>
              <button type="button" onClick={props.onConvert}
                className="pixel-btn mt-2.5 min-h-[46px] w-full bg-[var(--vermillion)] px-4 py-2.5 font-black text-white sm:min-h-0">
                轉正式帳號，正式挑戰
              </button>
            </div>
          ) : trialResult ? (
            <div className="pixel-panel bg-[var(--surface)] px-3 py-3 text-center" role="status">
              <p className="text-[13px] font-black text-[var(--dim)]">
                試玩成績（不上榜，若上榜約第 {trialResult.rank} 名）
              </p>
              <p className={`pixel-title text-3xl ${trialResult.score >= 0 ? "text-[var(--accent)]" : "text-[var(--vermillion)]"}`}>
                {trialResult.score >= 0 ? "+" : ""}{fmt(trialResult.score)} 元
              </p>
              <p className="mt-1 text-[13px] font-bold text-[var(--dim)] tabular-nums">
                接待 {trialResult.served} 位・轉正式帳號可正式挑戰上榜＋領參賽獎勵，進度完整保留
              </p>
              <button type="button" onClick={props.onConvert}
                className="pixel-btn mt-2.5 min-h-[46px] w-full bg-[var(--vermillion)] px-4 py-2.5 font-black text-white sm:min-h-0">
                轉正式帳號，正式挑戰
              </button>
            </div>
          ) : data.challenge.myEntry ? (
            <div className="pixel-panel bg-[var(--surface)] px-3 py-3 text-center" role="status">
              <p className="text-[13px] font-black text-[var(--dim)]">今日成績（目前第 {data.challenge.myEntry.rank} 名）</p>
              <p className={`pixel-title text-3xl ${data.challenge.myEntry.score >= 0 ? "text-[var(--accent)]" : "text-[var(--vermillion)]"}`}>
                {data.challenge.myEntry.score >= 0 ? "+" : ""}{fmt(data.challenge.myEntry.score)} 元
              </p>
              <p className="mt-1 text-[13px] font-bold text-[var(--dim)] tabular-nums">
                接待 {data.challenge.myEntry.served} 位・賣出 {data.challenge.myEntry.itemsSold} 份・
                浪費 {data.challenge.myEntry.waste} 份・備料 {data.challenge.myEntry.prep} 份・
                定價 {data.challenge.myEntry.pricePct > 0 ? "+" : ""}{data.challenge.myEntry.pricePct}%・
                {FOCUS_LABEL[data.challenge.myEntry.focus] ?? data.challenge.myEntry.focus}
              </p>
              <p className="mt-1 text-[13px] font-black">明天換一組新條件，再來挑戰！</p>
            </div>
          ) : (
            <div className="pixel-panel bg-[var(--bg-deep)] px-3 py-3">
              <p className="mb-2 font-black">
                {props.isGuest ? "訪客試玩：你的決策（不上榜、不領獎）" : "你的今晚決策"}
              </p>
              <div className="space-y-2">
                <Stepper label="備料份數" value={prep} min={15} max={90} step={5} unit="份" onChange={setPrep} />
                <Stepper label="定價調整" value={pricePct} min={-20} max={30} step={5} unit="%" onChange={setPricePct} />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-black">專注</span>
                  <span className="grid grid-cols-3 gap-1" role="group" aria-label="挑戰專注">
                    {(Object.keys(FOCUS_LABEL) as Focus[]).map((f) => (
                      <button key={f} type="button" aria-pressed={focus === f}
                        aria-label={`專注${FOCUS_LABEL[f]}`}
                        onClick={() => setFocus(f)}
                        className={`pixel-btn min-h-[44px] px-2.5 py-1.5 text-[13px] font-black sm:min-h-0 ${
                          focus === f ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)]"}`}>
                        {FOCUS_LABEL[f]}
                      </button>
                    ))}
                  </span>
                </div>
              </div>
              {confirmPlay ? (
                <div className="mt-3">
                  <p className="text-[13px] font-black leading-snug text-[var(--accent)]" role="alert">
                    {props.isGuest
                      ? "試玩一天一次，不上榜不領獎。確定用備料 "
                      : "一天只能挑戰一次，成績立刻上榜不能重打。確定用備料 "}{prep} 份、
                    定價 {pricePct > 0 ? "+" : ""}{pricePct}%、{FOCUS_LABEL[focus]}出戰？
                  </p>
                  <div className="mt-2 flex gap-1.5">
                    <button type="button" disabled={play.isPending}
                      onClick={() => play.mutate()}
                      className="pixel-btn min-h-[48px] flex-1 bg-[var(--vermillion)] px-3 py-2.5 font-black text-white disabled:opacity-50 sm:min-h-0">
                      {play.isPending ? "結算中…" : props.isGuest ? "確定試玩！" : "確定挑戰！"}
                    </button>
                    <button type="button" disabled={play.isPending}
                      onClick={() => setConfirmPlay(false)}
                      className="pixel-btn min-h-[48px] flex-1 bg-[var(--surface)] px-3 py-2.5 font-black sm:min-h-0">
                      再想想
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmPlay(true)}
                  aria-label={props.isGuest ? "開始每日挑戰試玩" : "開始今日每日挑戰"}
                  className="pixel-btn mt-3 flex min-h-[50px] w-full items-center justify-center gap-2 bg-[var(--vermillion)] px-4 py-3 text-[16px] font-black text-white sm:min-h-0">
                  <Swords size={19} aria-hidden="true" />
                  {props.isGuest
                    ? "開始試玩（不上榜）"
                    : `開始挑戰（領 ${data.challenge.reward} 元參賽獎勵）`}
                </button>
              )}
            </div>
          )}

          <h3 className="pt-1 font-black">今日挑戰榜</h3>
          <BoardList board={data.boards.challenge} unit="元利潤"
            emptyText={data.myStats.challengeBest !== null
              ? `今天還沒有人挑戰。你的挑戰最佳 ${fmt(data.myStats.challengeBest)} 元，第一名等你來拿！`
              : `今天還沒有人挑戰。你的單晚最佳利潤 ${fmt(s.bestProfit)} 元，第一名等你來拿！`} />
        </div>
      )}

      {data && tab === "cohort" && (
        <div className="space-y-2.5">
          <p className="text-[13px] font-bold leading-snug text-[var(--dim)]">
            你在「{data.cohortLabel}」，跟進度相近的攤主比累計獲利，
            老手不會碾壓新手。{props.isGuest && "（訪客不上榜，轉正式帳號後入榜）"}
          </p>
          <BoardList board={data.boards.cohort} unit="元累計獲利"
            emptyText={`這一組還沒有正式帳號玩家上榜。你的累計獲利 ${fmt(s.totalProfit)} 元、單晚最佳 ${fmt(s.bestProfit)} 元，先跟自己比！`} />
        </div>
      )}
      {data && tab === "collection" && (
        <div className="space-y-2.5">
          <p className="text-[13px] font-bold leading-snug text-[var(--dim)]">
            客人收藏卡收集張數排名，神秘客的暗金卡最難拿。
            {props.isGuest && "（訪客不上榜）"}
          </p>
          <BoardList board={data.boards.collection} unit="張收藏卡"
            emptyText={`還沒有人上榜。你已收集 ${s.cardsCollected} 張客人卡，繼續接待客人收集吧！`} />
        </div>
      )}
      {data && tab === "weekly" && (
        <div className="space-y-2.5">
          <p className="text-[13px] font-bold leading-snug text-[var(--dim)]">
            本週利潤排名，每週一重置——新的一週人人有機會衝第一。
            {props.isGuest && "（訪客不上榜）"}
          </p>
          <BoardList board={data.boards.weekly} unit="元本週利潤"
            emptyText="本週還沒有人開攤，你來當第一個。" />
        </div>
      )}
      {data && tab === "reputation" && (
        <div className="space-y-2.5">
          <p className="text-[13px] font-bold leading-snug text-[var(--dim)]">
            口碑排名：速度、品質、價格都顧好，客人自然給好評。
            {props.isGuest && "（訪客不上榜）"}
          </p>
          <BoardList board={data.boards.reputation} unit="口碑"
            emptyText={`還沒有人上榜。你的口碑 ${s.reputation}，今晚先把口碑衝起來！`} />
        </div>
      )}

      {tab === "achievements" && (
        <div className="space-y-2.5">
          <p className="flex items-center gap-1.5 font-black">
            <Award size={18} className="text-[var(--accent)]" aria-hidden="true" />
            已達成 {doneCount} / {achievements.length} 個成就
            {data && data.myStats.challengeBest !== null && (
              <span className="ml-auto text-[13px] text-[var(--dim)] tabular-nums">
                挑戰最佳 {fmt(data.myStats.challengeBest)} 元
              </span>
            )}
          </p>
          <ul className="grid grid-cols-1 gap-1.5 min-[520px]:grid-cols-2" aria-label="成就列表">
            {achievements.map((a) => {
              const done = a.current >= a.target;
              const pct = Math.min(100, Math.round((a.current / a.target) * 100));
              const Icon = a.icon;
              return (
                <li key={a.title}
                  className={`pixel-chip px-2.5 py-2 ${done ? "bg-[#4a4230]" : "bg-[var(--surface)]"}`}
                  aria-label={`${a.title}：${a.desc}，進度 ${fmt(Math.min(a.current, a.target))} / ${fmt(a.target)}${a.unit}${done ? "，已達成" : ""}`}>
                  <span className="flex items-center gap-1.5 font-black">
                    <Icon size={17} className={done ? "text-[var(--accent)]" : "text-[var(--dim)]"} aria-hidden="true" />
                    {a.title}
                    {done
                      ? <Check size={16} className="ml-auto text-[var(--mint)]" aria-hidden="true" />
                      : <Lock size={14} className="ml-auto text-[var(--dim)]" aria-hidden="true" />}
                  </span>
                  <span className="mt-0.5 block text-[12px] font-bold leading-snug text-[var(--dim)]">{a.desc}</span>
                  <span className="mt-1.5 flex items-center gap-1.5">
                    <span className="pixel-chip h-2.5 flex-1 overflow-hidden bg-white/10" aria-hidden="true">
                      <span className="block h-full" style={{
                        width: `${pct}%`,
                        background: done ? "var(--accent)" : "var(--mint)",
                      }} />
                    </span>
                    <span className="shrink-0 text-[11px] font-black tabular-nums">
                      {fmt(Math.min(a.current, a.target))}/{fmt(a.target)}{a.unit}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <button
        type="button"
        disabled={sharing}
        onClick={() => void share()}
        aria-label="產生分享戰績圖"
        className="pixel-btn mt-3 flex min-h-[50px] w-full items-center justify-center gap-2 bg-[var(--surface)] px-4 py-3 font-black disabled:opacity-50 sm:min-h-0"
      >
        <Share2 size={18} className="text-[var(--accent)]" aria-hidden="true" />
        {sharing ? "戰績圖產生中…" : "分享戰績圖"}
      </button>
    </section>
  );
}
