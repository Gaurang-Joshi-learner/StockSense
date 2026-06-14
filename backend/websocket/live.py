import asyncio
from fastapi import WebSocket, WebSocketDisconnect
from engine.data.fetcher import fetch_ohlcv

class ConnectionManager:
    def __init__(self):
        self.active: dict = {}
    async def connect(self, ws: WebSocket, ticker: str):
        await ws.accept()
        self.active.setdefault(ticker,[]).append(ws)
    def disconnect(self, ws: WebSocket, ticker: str):
        if ticker in self.active:
            self.active[ticker] = [w for w in self.active[ticker] if w != ws]
    async def broadcast(self, ticker: str, data: dict):
        dead = []
        for ws in self.active.get(ticker,[]):
            try: await ws.send_json(data)
            except: dead.append(ws)
        for ws in dead: self.disconnect(ws, ticker)

manager = ConnectionManager()

async def websocket_endpoint(websocket: WebSocket, ticker: str, exchange: str = "NSE"):
    await manager.connect(websocket, ticker)
    try:
        while True:
            try:
                df = fetch_ohlcv(ticker.upper(), "1d", exchange)
                if not df.empty:
                    last = df.iloc[-1]
                    prev = df.iloc[-2] if len(df)>1 else last
                    change = float(last["Close"]) - float(prev["Close"])
                    await manager.broadcast(ticker, {
                        "ticker":ticker.upper(),"exchange":exchange,
                        "price":round(float(last["Close"]),2),
                        "change":round(change,2),
                        "change_pct":round(change/float(prev["Close"])*100,2),
                        "volume":int(last["Volume"]),
                        "high":round(float(last["High"]),2),
                        "low":round(float(last["Low"]),2),
                        "open":round(float(last["Open"]),2),
                        "timestamp":str(last.name),
                    })
            except Exception as e:
                await websocket.send_json({"error":str(e)})
            await asyncio.sleep(5)
    except WebSocketDisconnect:
        manager.disconnect(websocket, ticker)
