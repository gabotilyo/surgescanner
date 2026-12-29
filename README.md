# Crypto Price Scanner

A mobile-friendly web app that watches USDT perpetual futures on MEXC and Binance, with sound and Telegram price alerts. No build step and no exchange API keys.

## Features

- **Surge scanner:** alerts when a coin rises 5% or more (adjustable) above its lowest price of the last 5 minutes, and lists the top movers. Coins below a minimum 24h volume are skipped.
- **Drop scanner:** alerts when a coin falls 5% or more (adjustable) below its highest price of the last 5 minutes, and lists the biggest drops.
- **Price alerts:** add, name, edit, pause, resume and remove target prices. Each alert shows when it was added and edited, and how long ago it was armed. The name appears beside the coin and in the Telegram message. With Telegram connected, alerts are shared across devices and checked while the app is closed.
- **Golden cross:** finds coins whose 50 SMA is still below the 200 SMA but closing in, on 15m, 1h, 4h or 1d candles.
- **MACD scanner:** lists coins whose last closed candle meets all of these (MACD 12, 26, 9):
  - MACD line crosses above the signal line
  - MACD line is below zero
  - Close is above the EMA 200
  - Volume is above the average of the previous 20 candles
  - 24h turnover meets your minimum (default 1,000,000 USDT)
- **Liquidity:** lists coins whose last closed candle swept a swing high (buy side) or swing low (sell side) and closed back inside, shows the nearest untouched zones for a chosen coin, and can alert on new sweeps.
- **Hammer scan:** finds hammers at swing lows (RSI below 40) and hanging men at swing highs (RSI above 60) with above-average volume, on 15m, 1h, 4h or 1d. Shows Waiting, Confirmed or Failed with entry, stop and a 2:1 target.
- **Sounds:** three short beeps for a surge, a custom 3-second sound for a price alert, and two falling tones for a sweep.
- **Telegram status:** a badge beside **Connect Telegram** shows whether you're connected.
- Responsive design with a colour for each tab. On phones, the tabs sit at the bottom.
- **Trading sessions:** a bar at the top shows whether the Asian, London and New York sessions are open, and when each opens or closes.
- Starts scanning **MEXC** when opened. Binance can be selected at any time.

## Files

| File | Purpose |
|---|---|
| `index.html` | The app |
| `manifest.json`, `icon-192.png`, `icon-512.png` | Install to home screen |
| `telegram-worker.js` | Cloudflare Worker for Telegram alerts, sync and backup MEXC candle history |

## Run it

1. Upload the files to this repository.
2. Go to **Settings → Pages**, choose **Deploy from a branch**, then `main`.
3. Open `https://<username>.github.io/<repository>/`.

On Android, use Chrome's **⋮ → Add to Home screen**.

## Telegram alerts (optional)

1. Create a bot with **@BotFather**, send it a message, then find your chat ID at `https://api.telegram.org/bot<TOKEN>/getUpdates`.
2. Create a Cloudflare Worker, paste in `telegram-worker.js` and deploy.
3. Add the secrets `TG_TOKEN`, `TG_CHAT` and `KEY` (a long random password you make up).
4. Create a KV namespace and bind it as `ALERTS`.
5. Add the Cron Trigger `* * * * *`.
6. In the app, open **Price alerts**, enter the Worker URL and `KEY`, and tap **Connect Telegram**.

**Never commit your bot token or `KEY` to this repository.**

## Limitations

- Surge, golden cross, MACD and liquidity scanning only run while the app is open. Telegram covers price alerts only.
- With the app closed, Telegram alerts use MEXC prices, including alerts added on Binance. Checks run every 10 to 60 seconds depending on the number of coins, and new alerts can take a minute or two to be picked up.
- Up to 40 price alerts.
- The MACD scanner defaults to 1-day candles. On shorter timeframes, the volume average covers 20 candles, not 20 days. Coins with fewer than 220 candles are skipped.
- Browsers may require one tap before playing sound, and may pause the app when the phone is locked.
- Surge history starts when the app opens.

## Disclaimer

For information only, not financial advice. Alerts can be late, wrong or missed, so use your exchange's stop-loss orders. Exchange access and futures trading are restricted in some countries, including the Philippines. Check what you can legally use.
