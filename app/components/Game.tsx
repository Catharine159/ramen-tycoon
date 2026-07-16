"use client";

import { useEffect, useRef, useState } from "react";

type GameState = {
  money: number;
  queue: number;
  bowlsServed: number;
  recipeLevel: number;
  cookLevel: number;
  kitchenLevel: number;
};

const STARTING_STATE: GameState = {
  money: 20,
  queue: 0,
  bowlsServed: 0,
  recipeLevel: 0,
  cookLevel: 0,
  kitchenLevel: 0,
};

const SAVE_KEY = "ramen-tycoon-save";
const CUSTOMER_ARRIVAL_MS = 1500;

function pricePerBowl(state: GameState) {
  return 5 + state.recipeLevel * 3;
}

function maxQueue(state: GameState) {
  return 4 + state.kitchenLevel * 3;
}

function upgradeCost(baseCost: number, multiplier: number, level: number) {
  return Math.round(baseCost * Math.pow(multiplier, level));
}

const UPGRADES = [
  {
    key: "recipeLevel" as const,
    emoji: "🍜",
    name: "Better Recipe",
    describe: (s: GameState) => `+3 gold per bowl (now ${pricePerBowl(s)}g)`,
    baseCost: 15,
    multiplier: 1.6,
  },
  {
    key: "cookLevel" as const,
    emoji: "👨‍🍳",
    name: "Hire a Cook",
    describe: (s: GameState) =>
      s.cookLevel === 0
        ? "Auto-serves waiting customers"
        : `Auto-serves every ${(Math.max(2000 - s.cookLevel * 300, 500) / 1000).toFixed(1)}s`,
    baseCost: 30,
    multiplier: 1.8,
  },
  {
    key: "kitchenLevel" as const,
    emoji: "🏮",
    name: "Bigger Kitchen",
    describe: (s: GameState) => `+3 max queue (now ${maxQueue(s)})`,
    baseCost: 20,
    multiplier: 1.7,
  },
];

export default function Game() {
  const [state, setState] = useState<GameState>(STARTING_STATE);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(SAVE_KEY);
    if (saved) {
      try {
        setState(JSON.parse(saved));
      } catch {
        // ignore corrupted save
      }
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  }, [state, loaded]);

  const serveOne = () => {
    setState((s) => {
      if (s.queue <= 0) return s;
      return {
        ...s,
        queue: s.queue - 1,
        money: s.money + pricePerBowl(s),
        bowlsServed: s.bowlsServed + 1,
      };
    });
  };

  const serveOneRef = useRef(serveOne);
  serveOneRef.current = serveOne;

  useEffect(() => {
    const id = setInterval(() => {
      setState((s) => (s.queue >= maxQueue(s) ? s : { ...s, queue: s.queue + 1 }));
    }, CUSTOMER_ARRIVAL_MS);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (state.cookLevel <= 0) return;
    const intervalMs = Math.max(2000 - state.cookLevel * 300, 500);
    const id = setInterval(() => serveOneRef.current(), intervalMs);
    return () => clearInterval(id);
  }, [state.cookLevel]);

  const buyUpgrade = (key: (typeof UPGRADES)[number]["key"], baseCost: number, multiplier: number) => {
    setState((s) => {
      const cost = upgradeCost(baseCost, multiplier, s[key]);
      if (s.money < cost) return s;
      return { ...s, money: s.money - cost, [key]: s[key] + 1 };
    });
  };

  const resetGame = () => {
    if (confirm("Reset your shop back to day one?")) {
      localStorage.removeItem(SAVE_KEY);
      setState(STARTING_STATE);
    }
  };

  return (
    <div className="min-h-screen bg-orange-50 dark:bg-zinc-950 flex flex-col items-center px-4 py-10">
      <div className="w-full max-w-xl">
        <header className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-orange-900 dark:text-orange-200">
            🍜 Ramen Tycoon
          </h1>
          <div className="text-lg font-semibold text-orange-800 dark:text-orange-300">
            {state.money}g
          </div>
        </header>

        <section className="bg-white dark:bg-zinc-900 rounded-2xl shadow p-6 mb-6 text-center">
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-2">
            {state.queue} / {maxQueue(state)} customers waiting
          </p>
          <p className="text-3xl mb-4" aria-hidden>
            {"🙋".repeat(state.queue) || "—"}
          </p>
          <button
            onClick={serveOne}
            disabled={state.queue === 0}
            className="w-full py-3 rounded-xl bg-orange-600 text-white font-semibold text-lg disabled:bg-zinc-300 disabled:text-zinc-500 hover:bg-orange-700 transition-colors"
          >
            Serve Ramen (+{pricePerBowl(state)}g)
          </button>
          <p className="text-xs text-zinc-400 mt-3">
            {state.bowlsServed} bowls served total
          </p>
        </section>

        <section className="bg-white dark:bg-zinc-900 rounded-2xl shadow p-6">
          <h2 className="font-semibold text-zinc-700 dark:text-zinc-300 mb-4">Upgrades</h2>
          <div className="flex flex-col gap-3">
            {UPGRADES.map((u) => {
              const level = state[u.key];
              const cost = upgradeCost(u.baseCost, u.multiplier, level);
              const affordable = state.money >= cost;
              return (
                <div
                  key={u.key}
                  className="flex items-center justify-between gap-3 border border-zinc-100 dark:border-zinc-800 rounded-xl p-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl" aria-hidden>{u.emoji}</span>
                    <div>
                      <p className="font-medium text-zinc-800 dark:text-zinc-200">
                        {u.name}{" "}
                        <span className="text-xs text-zinc-400">Lv.{level}</span>
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {u.describe(state)}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => buyUpgrade(u.key, u.baseCost, u.multiplier)}
                    disabled={!affordable}
                    className="shrink-0 px-3 py-2 rounded-lg bg-orange-100 text-orange-800 text-sm font-semibold disabled:bg-zinc-100 disabled:text-zinc-400 hover:bg-orange-200 transition-colors"
                  >
                    {cost}g
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <button
          onClick={resetGame}
          className="mt-6 text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 underline mx-auto block"
        >
          Reset game
        </button>
      </div>
    </div>
  );
}
