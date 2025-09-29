
export const smartBotScript = `
import os, csv, argparse, time, math, traceback
from datetime import datetime, timedelta
import requests
import ssl, certifi, pytz
import yfinance as yf
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import mplfinance as mpf
from io import BytesIO

# --- ИМПОРТЫ ДЛЯ TELEGRAM-КОМАНД ---

from telegram.ext import Updater, CommandHandler
from telegram import ParseMode
import threading

# ----------------------------------------

# SSL fix
ssl._create_default_https_context = lambda: ssl.create_default_context(cafile=certifi.where())

# ---------------- CONFIG ----------------

# --- ВАШИ УЧЕТНЫЕ ДАННЫЕ ВСТАВЛЕНЫ НИЖЕ ---

TOKEN = "8416048420:AAEmA1FitnwWyTNfEASOxEJ2swgAEd3dngo"
CHAT_ID = "7927908907"

# ------------------------------------------

# РАСШИРЕННЫЙ СПИСОК ТИКЕРОВ (25 шт.)
TICKERS = [
# Акции (NYSE/NASDAQ)
"AAPL", "MSFT", "GOOGL", "AMZN", "TSLA", "NVDA", "JPM", "V", "PG", "NFLX",
"JNJ", "WMT", "DIS", "KO", "PFE", "BAC", "XOM", "CVX", "COST", "CRM",
# Криптовалюты (USD-пары)
"BTC-USD", "ETH-USD", "BNB-USD", "SOL-USD", "DOGE-USD",
# Индексы/ETF
"SPY", "QQQ"
]

START_CAPITAL = 10000.0

# Risk / trading params
BASE_RISK_PER_TRADE = 0.02           # Базовый риск на сделку (2%)
MAX_RISK_PER_TRADE_DYNAMIC = 0.02    # Динамический риск, меняется функцией
MAX_ALLOC_PERCENT_OF_EQUITY = 0.5
COMMISSION_PERCENT = 0.001
SLIPPAGE_PERCENT = 0.0005

# Стратегические параметры
ADX_PERIOD = 14
ADX_TREND_THRESHOLD = 25
TRAILING_ATR_MULT = 2.0
PARTIAL_EXIT_FRACTION = 0.5
CORRELATION_THRESHOLD = 0.8          # Максимально допустимая корреляция с открытыми позициями
RISK_TAPERING_STREAK = 3             # Серия убытков для снижения риска

# Тайминги
DATA_FETCH_INTERVAL = 900            # 15 минут (увеличен из-за большого числа тикеров)
ANALYZE_INTERVAL = 1.0
REPORT_INTERVAL = 600                # 10 минут
TRADE_COOLDOWN = 60
HISTORY_CSV = "history_v6.csv"

# Per-ticker settings
TICKER_SETTINGS = {
"AAPL": {"RSI": 12, "BB_WND": 20, "ATR_MULT": 2.5, "ATR_TP_MULT": 5.0, "ATR_PERIOD": 14},
"TSLA": {"RSI": 14, "BB_WND": 25, "ATR_MULT": 3.0, "ATR_TP_MULT": 6.0, "ATR_PERIOD": 14},
"SPY": {"RSI": 14, "BB_WND": 20, "ATR_MULT": 2.5, "ATR_TP_MULT": 4.0, "ATR_PERIOD": 14},
"BTC-USD": {"RSI": 10, "BB_WND": 15, "ATR_MULT": 4.0, "ATR_TP_MULT": 8.0, "ATR_PERIOD": 14},
"ETH-USD": {"RSI": 12, "BB_WND": 18, "ATR_MULT": 3.5, "ATR_TP_MULT": 7.0, "ATR_PERIOD": 14},
# Добавляем стандартные настройки для новых акций
**{t: {"RSI": 14, "BB_WND": 20, "ATR_MULT": 2.5, "ATR_TP_MULT": 4.0, "ATR_PERIOD": 14} for t in TICKERS if t not in ["AAPL", "TSLA", "BTC-USD", "ETH-USD", "SPY"]},
}

NY_TZ = pytz.timezone("US/Eastern")

# ---------------- GLOBAL LIVE STATE & CONTROL ----------------

LIVE_CAPITAL = float(START_CAPITAL)
LIVE_POSITIONS = {t: {"qty": 0.0, "entry_price": 0.0, "atr_at_entry": None, "sl": None, "tp": None, "last_trade_time": 0} for t in TICKERS}
BOT_RUNNING = False
LIVE_CAPITAL_LOCK = threading.Lock()

# --- НОВЫЙ ГЛОБАЛЬНЫЙ СТАТУС ДЛЯ УПРАВЛЕНИЯ РИСКОМ ---
# Используется для расчета корреляции, MDD и динамического риска
LIVE_TRADES_HISTORY = []
LAST_RISK_CHECK = time.time()

# --------------------------------------------------------

def is_market_open_nyse():
    """Placeholder function to check if the market is open."""
    return True

def append_history_csv(trade_data):
    """Placeholder for CSV writing."""
    pass

# ---------------- HELPERS ----------------

def send_message(text):
  if not TOKEN or not CHAT_ID:
    print("Telegram TOKEN/CHAT_ID not set. Skipping message.")
    return
  url = f"https://api.telegram.org/bot{TOKEN}/sendMessage"
  try:
    requests.post(url, data={"chat_id": CHAT_ID, "text": text, "parse_mode": "HTML"}, timeout=10)
  except Exception as e:
    print("TG send error:", e)

def download_safe(ticker, period="5d", interval="5m", retries=3):
    """Загрузка с повторными попытками."""
    for i in range(retries):
        try:
            # Для дневного графика нужны более глубокие данные
            if interval == "1d": period = "1y"
            # Для Crypto yfinance может требовать longer period
            elif "-USD" in ticker: period = "15d"

            df = yf.download(ticker, period=period, interval=interval, progress=False, auto_adjust=True, threads=False)
            if df is not None and not df.empty:
                return df.dropna()
            
            # Если данные пустые, ждем и пробуем снова
            time.sleep(1 + i * 2)
            
        except Exception as e:
            print(f"Download error {ticker} ({interval}) attempt {i+1}/{retries}: {e}")
            time.sleep(1 + i * 2)
            
    return None

def compute_rsi(series, period=14):
  delta = series.diff()
  gain = (delta.where(delta > 0, 0)).ewm(alpha=1/period, adjust=False).mean()
  loss = (-delta.where(delta < 0, 0)).ewm(alpha=1/period, adjust=False).mean()
  rs = gain / (loss + 1e-12)
  return 100 - (100 / (1 + rs))

def compute_bollinger(series, window=20, k=2):
  sma = series.rolling(window=window).mean()
  std = series.rolling(window=window).std()
  upper = sma + k * std
  lower = sma - k * std
  # Добавляем Bollinger Band Width для фильтра сжатия
  band_width = (upper - lower) / sma * 100
  return upper, lower, sma, band_width

def compute_atr(df, period=14):
  high, low, close = df['High'], df['Low'], df['Close']
  tr1 = high - low
  tr2 = (high - close.shift(1)).abs()
  tr3 = (low - close.shift(1)).abs()
  tr = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)
  return tr.ewm(span=period, adjust=False).mean()

def compute_adx(high, low, close, period=14):
  # (Функция ADX остается без изменений)
  df = pd.DataFrame({'high': high, 'low': low, 'close': close})
  df['plus_dm'] = df['high'].diff()
  df['minus_dm'] = df['low'].diff()
  df['plus_dm'] = df.apply(lambda row: row['plus_dm'] if row['plus_dm'] > 0 and row['plus_dm'] > row['minus_dm'] else 0, axis=1)
  df['minus_dm'] = df.apply(lambda row: abs(row['minus_dm']) if row['minus_dm'] < 0 and abs(row['minus_dm']) > row['plus_dm'] else 0, axis=1)
  tr1 = pd.DataFrame(df['high'] - df['low'])
  tr2 = pd.DataFrame(abs(df['high'] - df['close'].shift(1)))
  tr3 = pd.DataFrame(abs(df['low'] - df['close'].shift(1)))
  tr = pd.concat([tr1, tr2, tr3], axis=1, join='inner').max(axis=1)
  atr = tr.ewm(alpha=1/period, adjust=False).mean()
  plus_di = 100 * (df['plus_dm'].ewm(alpha=1/period, adjust=False).mean() / (atr + 1e-12))
  minus_di = 100 * (df['minus_dm'].ewm(alpha=1/period, adjust=False).mean() / (atr + 1e-12))
  dx = 100 * (abs(plus_di - minus_di) / (abs(plus_di + minus_di) + 1e-12))
  return dx.ewm(alpha=1/period, adjust=False).mean()

# ---------------- НОВЫЕ ФУНКЦИИ СИГНАЛА И ФИЛЬТРАЦИИ ----------------

def check_mta_trend(df_daily, current_price):
  """Многофреймовый анализ (MTA): Проверяет глобальный тренд на дневном графике (SMA200)."""
  if df_daily is None or df_daily.empty:
    return "neutral"

  df_daily['SMA200'] = df_daily['Close'].rolling(window=200).mean()
  last_sma = df_daily['SMA200'].iloc[-1]
  
  if pd.isna(last_sma): 
      return "neutral"
        
  if current_price > last_sma:
      return "bullish"
  elif current_price < last_sma:
      return "bearish"
  else:
      return "neutral"

def check_squeeze_filter(df, window=20):
  """Фильтр сжатия (Squeeze): Возвращает True, если волатильность низкая (BandWidth на 10-дневном минимуме)."""
  _, _, _, band_width = compute_bollinger(df['Close'], window=window)
  if band_width.empty: return False

  last_bw = band_width.iloc[-1]
  # Считаем 10-периодный минимум ширины полосы
  min_bw_10 = band_width.iloc[-10:-1].min()

  # Сжатие, если текущая ширина полосы близка к своему недавнему минимуму
  return last_bw <= min_bw_10 * 1.05

def get_signal_with_regime_filter(df, df_daily, ticker):
  """Основной генератор сигнала с учетом режима рынка и MTA."""
  settings = TICKER_SETTINGS.get(ticker, TICKER_SETTINGS.get("SPY", {}))
  rsi_p = settings.get("RSI", 14)
  bb_w = settings.get("BB_WND", 20)

  close, high, low = df['Close'], df['High'], df['Low']

  # 1. MTA Trend Check
  global_trend = check_mta_trend(df_daily, close.iloc[-1])
  
  # 2. Squeeze Check
  is_squeezing = check_squeeze_filter(df, window=bb_w)
  
  # 3. Regime Check (ADX)
  adx = compute_adx(high, low, close, period=ADX_PERIOD)
  sma10 = close.rolling(window=10).mean()
  sma30 = close.rolling(window=30).mean()
  rsi = compute_rsi(close, period=rsi_p)
  upper, lower, _, _ = compute_bollinger(close, window=bb_w)

  last_adx = adx.iloc[-1]
  
  signal = "hold"
  regime = "flat"
  
  if last_adx > ADX_TREND_THRESHOLD:
      regime = "trend"
      if sma10.iloc[-1] > sma30.iloc[-1] and sma10.iloc[-2] <= sma30.iloc[-2]:
           signal = "buy"
      elif sma10.iloc[-1] < sma30.iloc[-1] and sma10.iloc[-2] >= sma30.iloc[-2]:
           signal = "sell"
  else:
      regime = "flat"
      if is_squeezing: # Вход во флэте только после сжатия
          if rsi.iloc[-1] < 30 and close.iloc[-1] < lower.iloc[-1]:
              signal = "buy"
          elif rsi.iloc[-1] > 70 and close.iloc[-1] > upper.iloc[-1]:
              signal = "sell"
                
  # 4. FINAL FILTERING (MTA)
  if signal == "buy" and global_trend == "bearish": return "hold", f"{regime}|MTA_Filtered"
  if signal == "sell" and global_trend == "bullish": return "hold", f"{regime}|MTA_Filtered"
  
  # 5. Squeeze Filter Annotation (если сигнал не был отфильтрован)
  context = f"{regime}|MTA:{global_trend}"
  if is_squeezing: context += "|Squeeze"
  
  return signal, context

# ---------------- УПРАВЛЕНИЕ РИСКОМ ----------------

def update_dynamic_risk():
  """Обновляет MAX_RISK_PER_TRADE_DYNAMIC на основе последних сделок."""
  global MAX_RISK_PER_TRADE_DYNAMIC, LIVE_TRADES_HISTORY

  # Считаем последние N сделок (RISK_TAPERING_STREAK)
  last_n_trades = LIVE_TRADES_HISTORY[-RISK_TAPERING_STREAK:]
  if len(last_n_trades) < RISK_TAPERING_STREAK:
      MAX_RISK_PER_TRADE_DYNAMIC = BASE_RISK_PER_TRADE
      return

  # Проверяем, были ли все последние N сделок убыточными
  is_losing_streak = all(t['proceeds'] < 0 for t in last_n_trades if t['type'] in ['SELL_SL', 'SELL_SIGNAL'])

  if is_losing_streak:
      # Уменьшаем риск
      new_risk = BASE_RISK_PER_TRADE * 0.5 # Режем риск в 2 раза
      MAX_RISK_PER_TRADE_DYNAMIC = max(new_risk, 0.005) # Минимум 0.5%
      send_message(f"🚨 **Риск снижен:** Обнаружена серия из {RISK_TAPERING_STREAK} убытков. Новый риск на сделку: {MAX_RISK_PER_TRADE_DYNAMIC*100:.1f}%")
  else:
      # Возвращаем базовый риск, если серия поражений прервана
      if MAX_RISK_PER_TRADE_DYNAMIC != BASE_RISK_PER_TRADE:
          MAX_RISK_PER_TRADE_DYNAMIC = BASE_RISK_PER_TRADE
          send_message(f"✅ **Риск восстановлен:** Серия прервана. Риск на сделку: {MAX_RISK_PER_TRADE_DYNAMIC*100:.1f}%")

def check_correlation(ticker, price_lookup):
  """Проверяет, сильно ли коррелирует новый тикер с уже открытыми позициями."""
  global LIVE_POSITIONS

  open_positions = {t: pos for t, pos in LIVE_POSITIONS.items() if pos.get("qty", 0) > 0}
  if not open_positions: return False # Корреляция не важна, если нет открытых позиций

  # Получаем дневные данные для расчета 30-дневной корреляции
  df_new = download_safe(ticker, period="30d", interval="1d")
  if df_new is None or df_new.empty: return False 
  
  for t_open in open_positions.keys():
      df_open = download_safe(t_open, period="30d", interval="1d")
      if df_open is None or df_open.empty: continue
        
      # Объединяем цены и считаем корреляцию
      df_merged = pd.merge(df_new['Close'], df_open['Close'], left_index=True, right_index=True, suffixes=('_new', '_open'))
        
      if df_merged.empty: continue
            
      corr = df_merged['Close_new'].corr(df_merged['Close_open'])
        
      if corr > CORRELATION_THRESHOLD:
          return True # Корреляция слишком высока

  return False

# ---------------- ОТЧЕТНОСТЬ И МЕТРИКИ ----------------

def generate_performance_report(equity_now):
  """Рассчитывает и отправляет расширенный отчет о метриках."""
  global LIVE_TRADES_HISTORY

  if not LIVE_TRADES_HISTORY:
      return "Нет завершенных сделок для расчета метрик."

  df_hist = pd.DataFrame(LIVE_TRADES_HISTORY)
  
  # 1. Просадка (MDD)
  # Создаем историю капитала на основе сделок (простота: только закрытие сделок)
  df_closed = df_hist[df_hist['type'].isin(['SELL_SL', 'SELL_SIGNAL', 'SELL_PART'])]
  
  if df_closed.empty: return "Нет закрытых сделок для расчета просадки."
  
  # Считаем кумулятивный доход
  df_closed['CumulativeProceeds'] = df_closed['proceeds'].cumsum()
  
  # Рассчитываем MDD
  peak_equity = df_closed['CumulativeProceeds'].expanding().max()
  drawdown = peak_equity - df_closed['CumulativeProceeds']
  mdd = drawdown.max()
  
  # 2. Винрейт и Профит-фактор
  wins = df_closed[df_closed['proceeds'] > 0]
  losses = df_closed[df_closed['proceeds'] < 0]
  
  total_trades = len(df_closed)
  win_rate = (len(wins) / total_trades) * 100 if total_trades else 0
  
  total_gross_profit = wins['proceeds'].sum()
  total_gross_loss = losses['proceeds'].abs().sum()
  profit_factor = total_gross_profit / (total_gross_loss + 1e-12)

  report = (
      f"<b>📊 РАСШИРЕННЫЙ ОТЧЕТ 📊</b>\\n"
      f"Текущий капитал: <b>\${equity_now:.2f}</b> (Начальный: \${START_CAPITAL:.2f})\\n"
      f"Общее кол-во сделок: {total_trades}\\n"
      f"—\\n"
      f"**Процент побед (Win Rate):** {win_rate:.1f}%\\n"
      f"**Профит-фактор (PF):** {profit_factor:.2f}\\n"
      f"**Макс. просадка (MDD):** \${mdd:.2f}\\n"
      f"**Соотношение Риск/Прибыль:** {total_gross_profit/len(wins) / (total_gross_loss/len(losses) + 1e-12):.2f}\\n"
      f"—\\n"
      f"Динамический риск на сделку: {MAX_RISK_PER_TRADE_DYNAMIC*100:.1f}%\\n"
  )
  send_message(report)

# ---------------- LIVE LOOP ----------------

def live_loop():
  global LIVE_CAPITAL, LIVE_POSITIONS, BOT_RUNNING, LAST_RISK_CHECK

  send_message(f"<b>🤖 Live paper trading v6 started.</b> Tickers: {len(TICKERS)}. Current Capital <b>\${LIVE_CAPITAL:.2f}</b>")
  BOT_RUNNING = True

  data_cache = {}
  daily_data_cache = {}
  last_report_time = 0
  last_data_fetch_time = 0
  
  try:
      while BOT_RUNNING:
          now = time.time()
            
          # 1. Fetch data for all tickers (MTA 5m + 1d)
          if now - last_data_fetch_time >= DATA_FETCH_INTERVAL:
              send_message("⌛️ Загружаю данные... (1-2 минуты)")
              for t in TICKERS:
                  data_cache[t] = download_safe(t, period="5d", interval="5m")
                  daily_data_cache[t] = download_safe(t, period="1y", interval="1d")
              last_data_fetch_time = now
              send_message("✅ Загрузка завершена. Анализирую...")
            
          # 2. Risk Management Check
          if now - LAST_RISK_CHECK >= REPORT_INTERVAL / 2:
               with LIVE_CAPITAL_LOCK:
                  update_dynamic_risk()
                  LAST_RISK_CHECK = now
                    
          active_tickers = [t for t in TICKERS if t in data_cache and not data_cache[t].empty]
          price_lookup = {t: float(data_cache[t]['Close'].iloc[-1]) for t in active_tickers}
          atr_lookup = {t: float(compute_atr(data_cache[t]).iloc[-1]) for t in active_tickers}

          # 3. Manage existing positions (EXIT LOGIC)
          for t in active_tickers:
              pos = LIVE_POSITIONS.get(t)
              if not pos or pos.get("qty", 0) <= 0: continue
                
              price = price_lookup.get(t)
              atr_now = atr_lookup.get(t)
              if price is None or atr_now is None: continue
                
              # Trailing Stop (обновление SL)
              if price > pos["entry_price"]:
                  new_sl = price - (atr_now * TRAILING_ATR_MULT)
                  if new_sl > pos["sl"]:
                      pos["sl"] = new_sl
                      LIVE_POSITIONS[t] = pos
                
              # Exit logic
              exit_type = None
              if price <= pos["sl"]: exit_type = "SELL_SL"
              elif pos["tp"] and price >= pos["tp"]: exit_type = "SELL_PART"
              else:
                  signal, _ = get_signal_with_regime_filter(data_cache[t], daily_data_cache.get(t), t)
                  if signal == "sell": exit_type = "SELL_SIGNAL"
                
              if exit_type:
                  with LIVE_CAPITAL_LOCK: 
                      entry_price = pos["entry_price"]
                        
                      if exit_type == "SELL_PART":
                          sell_qty = pos["qty"] * PARTIAL_EXIT_FRACTION
                          is_full_exit = False
                      else:
                          sell_qty = pos["qty"]
                          is_full_exit = True
                            
                      eff_price = price * (1 - SLIPPAGE_PERCENT)
                      proceeds = sell_qty * eff_price
                      commission = proceeds * COMMISSION_PERCENT
                      net = proceeds - commission
                      LIVE_CAPITAL += net
                        
                      trade_data = {"time": datetime.utcnow().isoformat(), "ticker": t, "type": exit_type, "price": eff_price, "qty": sell_qty, "proceeds": net - (sell_qty / pos["qty"] * (pos.get("commission", 0))), "commission": commission, "sl": pos["sl"], "tp": pos["tp"]}
                      LIVE_TRADES_HISTORY.append(trade_data)
                      append_history_csv(trade_data)

                      if is_full_exit:
                          send_message(f"<b>🔻 LIVE {exit_type}</b> {t} @ {eff_price:.4f} PnL=<b>\${net - (sell_qty * entry_price):.2f}</b>. Capital: \${LIVE_CAPITAL:.2f}")
                          LIVE_POSITIONS[t] = {"qty": 0.0, "entry_price": 0.0, "sl": None, "tp": None, "last_trade_time": time.time()}
                      else:
                          pos["qty"] -= sell_qty
                          pos["sl"] = entry_price # SL moved to Breakeven
                          pos["tp"] = None
                          pos["last_trade_time"] = time.time()
                          send_message(f"<b>🏁 LIVE PARTIAL TP</b> {t} sold {sell_qty:.6f} @ {eff_price:.4f} PnL=<b>\${net - (sell_qty * entry_price):.2f}</b> (SL->BE). Capital: \${LIVE_CAPITAL:.2f}")
                          LIVE_POSITIONS[t] = pos
                  continue 

          # 4. Look for new signals (ENTRY LOGIC)
          for t in active_tickers:
              df = data_cache[t]
              df_daily = daily_data_cache.get(t)
                
              # Пропускаем акции вне торговых часов, кроме крипты/индексов
              if not is_market_open_nyse() and t in ["AAPL", "MSFT", "GOOGL", "AMZN", "TSLA", "NVDA", "JPM", "V", "PG", "NFLX", "JNJ", "WMT", "DIS", "KO", "PFE", "BAC", "XOM", "CVX", "COST", "CRM"]:
                  continue

              pos = LIVE_POSITIONS.get(t, {})
              if time.time() - pos.get("last_trade_time", 0) < TRADE_COOLDOWN: continue
              if pos.get("qty", 0) > 0: continue

              signal, context = get_signal_with_regime_filter(df, df_daily, t)
              price = price_lookup.get(t)
              atr_now = atr_lookup.get(t)
                
              if signal == "buy":
                    
                  # --- ФИЛЬТР КОРРЕЛЯЦИИ ---
                  if check_correlation(t, price_lookup):
                      # send_message(f"🚫 **Correlation Filter:** {t} correlation is too high with existing positions. Signal ignored.")
                      continue
                  # -------------------------
                    
                  # Расчет позиции
                  equity = LIVE_CAPITAL + sum(p["qty"] * price_lookup.get(k, 0) for k, p in LIVE_POSITIONS.items())
                  eff_price = price * (1 + SLIPPAGE_PERCENT)
                  settings = TICKER_SETTINGS.get(t, TICKER_SETTINGS.get("SPY", {}))
                  sl_mult = settings.get("ATR_MULT", 2.5)
                  sl_dist = atr_now * sl_mult

                  if sl_dist <= 0: continue
                    
                  # --- ДИНАМИЧЕСКИЙ РИСК ---
                  risk_amount = equity * MAX_RISK_PER_TRADE_DYNAMIC
                  # -------------------------
                    
                  qty = risk_amount / sl_dist
                  alloc = qty * eff_price

                  if alloc > LIVE_CAPITAL or alloc > equity * MAX_ALLOC_PERCENT_OF_EQUITY: continue

                  commission = alloc * COMMISSION_PERCENT
                  sl = eff_price - sl_dist
                  tp_mult = settings.get("ATR_TP_MULT", 5.0)
                  tp = eff_price + (atr_now * tp_mult)
                    
                  with LIVE_CAPITAL_LOCK:
                      LIVE_CAPITAL -= alloc
                      LIVE_POSITIONS[t] = {"qty": qty, "entry_price": eff_price, "sl": sl, "tp": tp, "last_trade_time": time.time(), "commission": commission}
                    
                  send_message(f"<b>📈 LIVE BUY ({context})</b> {t} qty={qty:.6f} @ <b>{eff_price:.4f}</b> sl={sl:.4f} tp={tp:.4f}")
                  # send_trade_chart(t, df, "BUY", eff_price, context) # Отключено для снижения спама
                    
                  # Запись в историю, но proceeds (прибыль) пока 0
                  # append_history_csv({"time": datetime.utcnow().isoformat(), "ticker": t, "type": "BUY", "price": eff_price, "qty": qty, "allocation": alloc, "commission": commission, "sl": sl, "tp": tp, "proceeds": 0.0})


          # 5. Periodic report
          if now - last_report_time > REPORT_INTERVAL:
              equity = LIVE_CAPITAL + sum(p["qty"] * price_lookup.get(k, 0) for k, p in LIVE_POSITIONS.items())
              send_message(f"<b>📣 LIVE БАЛАНС:</b> Equity: <b>\${equity:.2f}</b> | Cash: \${LIVE_CAPITAL:.2f}")
              generate_performance_report(equity)
              last_report_time = now
                
          time.sleep(ANALYZE_INTERVAL)
            
  except Exception as e:
      error_msg = f"Live crashed: {e}\\n{traceback.format_exc()}"
      send_message(error_msg)
      print(error_msg)
      BOT_RUNNING = False

# ---------------- CLI AND TELEGRAM HANDLERS ----------------

# (CLI, start_handler, set_capital_handler, stop_handler - остаются без изменений)

def start_handler(update, context):
  """/start - Приветственное сообщение"""
  update.message.reply_text(
    "<b>🤖 SmartBot v6 Control:</b>\\n"
    "Бот использует <b>Многофреймовый анализ, динамический риск</b> и <b>корреляцию</b>.\\n"
    f"Отслеживается <b>{len(TICKERS)}</b> активов.\\n"
    "Для управления используйте команды:\\n"
    "<b>/setcapital [сумма]</b> - Установить новый начальный капитал (например: /setcapital 5000)\\n"
    "<b>/stop</b> - Отключить (остановить) бота.",
    parse_mode=ParseMode.HTML
  )

def set_capital_handler(update, context):
  """/setcapital [сумма] - Меняет LIVE_CAPITAL"""
  global LIVE_CAPITAL

  if not context.args:
      update.message.reply_text("Пожалуйста, укажите сумму. Пример: /setcapital 5000")
      return

  try:
      new_capital = float(context.args[0])
      if new_capital <= 0:
           update.message.reply_text("Сумма должна быть положительной.")
           return

      with LIVE_CAPITAL_LOCK:
          LIVE_CAPITAL = new_capital
      
      update.message.reply_text(f"✅ Успех: Новый начальный капитал установлен в <b>\${LIVE_CAPITAL:.2f}</b>. Изменения вступят в силу немедленно.", parse_mode=ParseMode.HTML)

  except ValueError:
      update.message.reply_text("Ошибка: Некорректный формат суммы. Используйте только цифры (напр., 5000 или 1000.50)")
  except Exception as e:
      update.message.reply_text(f"Произошла ошибка: {e}")

def stop_handler(update, context):
  """/stop - Останавливает цикл live_loop"""
  global BOT_RUNNING

  if not BOT_RUNNING:
      update.message.reply_text("Бот уже остановлен.")
      return
        
  BOT_RUNNING = False
  update.message.reply_text("🛑 <b>Получена команда на остановку.</b> Бот завершит текущий цикл и остановится. Пожалуйста, подождите 1-2 минуты.", parse_mode=ParseMode.HTML)


# CLI (для запуска)
def main():
  parser = argparse.ArgumentParser()
  parser.add_argument("--live", action="store_true", help="Run in live paper-trading mode")
  args = parser.parse_args()

  if args.live:
      updater = Updater(TOKEN, use_context=True)
      dp = updater.dispatcher

      dp.add_handler(CommandHandler("start", start_handler))
      dp.add_handler(CommandHandler("setcapital", set_capital_handler))
      dp.add_handler(CommandHandler("stop", stop_handler))
      
      updater.start_polling()
      print("Telegram Bot Polling started...")

      live_loop()

      updater.stop()
      print("Telegram Bot Polling stopped.")
      exit(0)

  parser.print_help()

if __name__ == "__main__":
  main()
`;
export default smartBotScript;

    