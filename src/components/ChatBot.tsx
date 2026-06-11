import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MessageSquare, Send, User, Bird, X, Maximize2, Loader2, 
  ArrowUpRight, ArrowDownRight, Star, Plus, Check, TrendingUp, 
  TrendingDown, Activity, BarChart3, Target, Eye
} from 'lucide-react';
import { chatWithAI } from '../services/geminiService';
import { cn } from '../utils/cn';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  imageUrl?: string;
  stockData?: any;
  compareData?: any[];
}

interface ChatBotProps {
  className?: string;
  title?: string;
  onOpenKeySelector?: () => void;
  context?: string;
  onTrade?: (symbol: string, type: 'BUY' | 'SELL', price?: number) => void;
  onSelectSymbol?: (symbol: string) => void;
  onAddToWatchlist?: (symbol: string) => void;
  realTimeQuotes?: Record<string, any>;
  watchlistSymbols?: string[];
}

// Inline SVG Sparkline graphing tool
const Sparkline: React.FC<{ data: number[] }> = ({ data }) => {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const width = 120;
  const height = 36;
  
  const points = data.map((val, index) => {
    const x = (index / (data.length - 1)) * width;
    const y = height - ((val - min) / range) * (height - 4) - 2;
    return `${x},${y}`;
  }).join(' ');

  const last = data[data.length - 1];
  const first = data[0];
  const isUp = last >= first;

  return (
    <div className="flex flex-col items-end gap-1">
      <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider">Trend (15d)</span>
      <svg className="overflow-visible" width={width} height={height}>
        <polyline
          fill="none"
          stroke={isUp ? "#10b981" : "#f43f5e"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
        {/* Glowing end point */}
        <circle
          cx={width}
          cy={height - ((last - min) / range) * (height - 4) - 2}
          r="3"
          className={cn(isUp ? "fill-emerald-400 animate-pulse" : "fill-rose-400 animate-pulse")}
        />
      </svg>
    </div>
  );
};

// Polished visual stock summary card
const StockCard: React.FC<{
  data: any;
  realTimeQuotes?: Record<string, any>;
  watchlistSymbols?: string[];
  onTrade?: (symbol: string, type: 'BUY' | 'SELL', price?: number) => void;
  onSelectSymbol?: (symbol: string) => void;
  onAddToWatchlist?: (symbol: string) => void;
}> = ({ data, realTimeQuotes, watchlistSymbols = [], onTrade, onSelectSymbol, onAddToWatchlist }) => {
  const { symbol, companyName, open, high, low, volume, rsi, signal, prediction, targetPrice, confidence, sparkline } = data;

  // Use real-time price if available
  const rtQuote = realTimeQuotes ? realTimeQuotes[symbol] : null;
  const currentPrice = rtQuote?.price || data.price;
  const changePercent = rtQuote ? (rtQuote.change * 100) : data.changePercent;
  const isPositive = changePercent >= 0;

  const isWatchlisted = watchlistSymbols.includes(symbol);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-4 mt-3 space-y-4 shadow-xl"
    >
      {/* Header section with recommendation badge */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <h4 className="text-white font-bold tracking-tight text-base">{symbol}</h4>
            <span className="px-1.5 py-0.5 bg-zinc-800 rounded text-[10px] text-zinc-400 font-mono uppercase">Stock</span>
          </div>
          <p className="text-zinc-400 text-xs truncate max-w-[200px] mt-0.5">{companyName}</p>
        </div>

        {/* Dynamic Action Rating Badge */}
        <div className={cn(
          "px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase border animate-pulse",
          signal === "BUY" && "bg-emerald-500/10 border-emerald-500/30 text-emerald-400",
          signal === "SELL" && "bg-rose-500/10 border-rose-500/30 text-rose-400",
          signal === "HOLD" && "bg-amber-500/10 border-amber-500/30 text-amber-400"
        )}>
          {signal === "BUY" ? "STRONG BUY" : signal === "SELL" ? "STRONG SELL" : "STABLE HOLD"}
        </div>
      </div>

      {/* Grid of central stats */}
      <div className="grid grid-cols-2 gap-4 items-center border-t border-b border-zinc-900 py-3">
        <div>
          <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider block">Real-time Price</span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-white font-mono">₹{currentPrice.toFixed(2)}</span>
            <span className={cn(
              "text-xs font-bold inline-flex items-center",
              isPositive ? "text-emerald-400" : "text-rose-400"
            )}>
              {isPositive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
              {Math.abs(changePercent).toFixed(2)}%
            </span>
          </div>
        </div>

        {/* SVG Sparkline */}
        {sparkline && sparkline.length > 0 && (
          <div className="flex justify-end">
            <Sparkline data={sparkline} />
          </div>
        )}
      </div>

      {/* RSI Gauge slider */}
      {rsi !== undefined && (
        <div className="space-y-1">
          <div className="flex justify-between text-[10px] text-zinc-500 font-mono">
            <span>RSI(14) Gauge: {rsi.toFixed(1)}</span>
            <span>{rsi < 30 ? "OVERSOLD" : rsi > 70 ? "OVERBOUGHT" : "NEUTRAL"}</span>
          </div>
          <div className="relative w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800/40">
            {/* Color bands */}
            <div className="absolute left-0 w-[30%] h-full bg-emerald-500/30" /> {/* Oversold */}
            <div className="absolute left-[30%] w-[40%] h-full bg-amber-500/20" /> {/* Neutral */}
            <div className="absolute left-[70%] w-[30%] h-full bg-rose-500/30" /> {/* Overbought */}
            {/* Interactive needle */}
            <div 
              className="absolute top-0 w-1.5 h-full bg-white rounded-full shadow-md transition-all duration-300" 
              style={{ left: `${Math.min(Math.max(rsi, 0), 100)}%`, transform: 'translateX(-50%)' }}
            />
          </div>
        </div>
      )}

      {/* Target prediction panel */}
      {targetPrice > 0 && (
        <div className="bg-zinc-900/60 border border-zinc-800/40 rounded-xl p-3 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider block">AI 5-Day Projection</span>
            <span className="text-sm font-extrabold text-white font-mono">₹{targetPrice.toFixed(2)}</span>
          </div>

          <div className="text-right space-y-0.5">
            <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider block">ML Confidence</span>
            <span className="text-xs font-bold text-emerald-400">{confidence}% Match</span>
          </div>
        </div>
      )}

      {/* Action triggers */}
      <div className="flex items-center gap-2 pt-1 flex-wrap sm:flex-nowrap">
        {onTrade && (
          <>
            <button
              onClick={() => onTrade(symbol, 'BUY', currentPrice)}
              className="flex-1 min-w-[70px] bg-emerald-500 hover:bg-emerald-400 active:scale-95 transition-all text-black font-black text-xs py-2 px-3 rounded-lg flex items-center justify-center gap-1 cursor-pointer shadow-lg shadow-emerald-500/10"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              BUY
            </button>
            <button
              onClick={() => onTrade(symbol, 'SELL', currentPrice)}
              className="flex-1 min-w-[70px] bg-rose-500 hover:bg-rose-400 active:scale-95 transition-all text-black font-black text-xs py-2 px-3 rounded-lg flex items-center justify-center gap-1 cursor-pointer shadow-lg shadow-rose-500/10"
            >
              <TrendingDown className="w-3.5 h-3.5" />
              SELL
            </button>
          </>
        )}
        
        {onAddToWatchlist && (
          <button
            onClick={() => onAddToWatchlist(symbol)}
            className={cn(
              "p-2 rounded-lg border transition-all active:scale-95 flex items-center justify-center cursor-pointer",
              isWatchlisted 
                ? "bg-zinc-900 border-amber-500/30 text-amber-500 hover:bg-zinc-850" 
                : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-900"
            )}
            title={isWatchlisted ? "Watchlisted" : "Add to Watchlist"}
          >
            {isWatchlisted ? <Check className="w-4 h-4" /> : <Star className="w-4 h-4" />}
          </button>
        )}

        {onSelectSymbol && (
          <button
            onClick={() => onSelectSymbol(symbol)}
            className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400 hover:bg-zinc-900 transition-all active:scale-95 flex items-center justify-center cursor-pointer"
            title="View Full Dashboard Chart"
          >
            <Eye className="w-4 h-4" />
          </button>
        )}
      </div>
    </motion.div>
  );
};

// Side-by-side comparison visual card
const CompareCard: React.FC<{
  data: any[];
  onTrade?: (symbol: string, type: 'BUY' | 'SELL', price?: number) => void;
}> = ({ data, onTrade }) => {
  if (!data || data.length < 2) return null;
  const [stock1, stock2] = data;

  const pctDiff = stock1.price > 0 ? (((stock2.price - stock1.price) / stock1.price) * 100).toFixed(1) : "0";

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-4 mt-3 space-y-4 shadow-xl"
    >
      <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
        <h4 className="text-white font-bold text-sm flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-emerald-500" />
          Market Intelligence Comparison
        </h4>
        <span className="text-[10px] text-zinc-500 font-mono bg-zinc-900 px-2 py-0.5 rounded">
          Spread: {pctDiff}%
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 divide-x divide-zinc-900">
        {/* Stock 1 detail */}
        <div className="space-y-3">
          <div>
            <span className="text-sm font-extrabold text-white font-mono block">{stock1.symbol}</span>
            <span className="text-[10px] text-zinc-400 truncate block mt-0.5">{stock1.name}</span>
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider block">Live Quote</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base font-bold text-white font-mono">₹{stock1.price.toFixed(1)}</span>
              <span className={cn("text-[10px] font-bold", stock1.changePercent >= 0 ? "text-emerald-400" : "text-rose-400")}>
                {stock1.changePercent >= 0 ? "+" : ""}{stock1.changePercent.toFixed(1)}%
              </span>
            </div>
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider block">AI Rating</span>
            <span className={cn(
              "text-xs font-black inline-block mt-0.5",
              stock1.signal === 'BUY' && "text-emerald-400",
              stock1.signal === 'SELL' && "text-rose-400",
              stock1.signal === 'HOLD' && "text-amber-400"
            )}>
              {stock1.signal}
            </span>
          </div>
          {onTrade && (
            <button
              onClick={() => onTrade(stock1.symbol, 'BUY', stock1.price)}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-black active:scale-95 transition-all font-black text-[10px] py-1.5 px-2 rounded-md flex items-center justify-center gap-1 cursor-pointer"
            >
              BUY {stock1.symbol}
            </button>
          )}
        </div>

        {/* Stock 2 detail */}
        <div className="pl-4 space-y-3">
          <div>
            <span className="text-sm font-extrabold text-white font-mono block">{stock2.symbol}</span>
            <span className="text-[10px] text-zinc-400 truncate block mt-0.5">{stock2.name}</span>
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider block">Live Quote</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base font-bold text-white font-mono">₹{stock2.price.toFixed(1)}</span>
              <span className={cn("text-[10px] font-bold", stock2.changePercent >= 0 ? "text-emerald-400" : "text-rose-400")}>
                {stock2.changePercent >= 0 ? "+" : ""}{stock2.changePercent.toFixed(1)}%
              </span>
            </div>
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider block">AI Rating</span>
            <span className={cn(
              "text-xs font-black inline-block mt-0.5",
              stock2.signal === 'BUY' && "text-emerald-400",
              stock2.signal === 'SELL' && "text-rose-400",
              stock2.signal === 'HOLD' && "text-amber-400"
            )}>
              {stock2.signal}
            </span>
          </div>
          {onTrade && (
            <button
              onClick={() => onTrade(stock2.symbol, 'BUY', stock2.price)}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-black active:scale-95 transition-all font-black text-[10px] py-1.5 px-2 rounded-md flex items-center justify-center gap-1 cursor-pointer"
            >
              BUY {stock2.symbol}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export const ChatBot: React.FC<ChatBotProps> = ({ 
  className, 
  title = "Storm Bird AI", 
  onOpenKeySelector, 
  context, 
  onTrade, 
  onSelectSymbol, 
  onAddToWatchlist, 
  realTimeQuotes, 
  watchlistSymbols = [] 
}) => {
  const [messages, setMessages] = useState<Message[]>([
    { 
      role: 'assistant', 
      content: 'Hello! I am Storm Bird AI, your advanced market intelligence assistant. Ask me about any Indian stock, request technical trend line analysis, or compare companies instantly.' 
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [lastErrorWasRateLimit, setLastErrorWasRateLimit] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSend = async (customText?: string) => {
    const textToSend = customText || input;
    if (!textToSend.trim() || isLoading) return;

    const userMessage = textToSend.trim();
    if (!customText) setInput('');

    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);
    setLastErrorWasRateLimit(false);

    try {
      const response = await chatWithAI(userMessage, context);
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: response.text,
        imageUrl: response.imageUrl,
        stockData: response.stockData,
        compareData: response.compareData
      }]);
      if (response.isRateLimit) {
        setLastErrorWasRateLimit(true);
      }
    } catch (error) {
      setMessages(prev => [...prev, { role: 'assistant', content: "Sorry, I encountered an error analytical processing. Please try again." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  // Suggested trade or query chips for direct fast action
  const suggestionChips = [
    { label: "🔍 RELIANCE info", query: "Analyze RELIANCE.NS price and trend" },
    { label: "📈 TCS prediction", query: "Can you provide the 5-day prediction model for TCS.NS?" },
    { label: "📰 News on INFY", query: "Get the latest market news and daily announcements on INFY.NS" },
    { label: "⚖️ Compare TCS vs INFY", query: "Compare TCS vs INFY side-by-side" },
    { label: "🎯 Best signals", query: "What are the latest buy or sell recommendations from your intelligence reports?" }
  ];

  return (
    <div className={cn("bg-zinc-900/50 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col h-[400px]", className)}>
      {/* Sleek chat header */}
      <div className="p-4 border-b border-zinc-800 bg-zinc-900/80 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="relative w-8 h-8 bg-emerald-500/10 rounded-lg flex items-center justify-center border border-emerald-500/20">
            <Bird className="w-5 h-5 text-emerald-500 animate-pulse" />
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-zinc-900 rounded-full" />
          </div>
          <div>
            <h3 className="text-sm font-black text-white tracking-wide">{title}</h3>
            <span className="text-[10px] text-emerald-400 font-bold block">● Real-time Broker Engine Connected</span>
          </div>
        </div>
      </div>

      {/* Messages area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide">
        {messages.map((msg, i) => (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            key={i}
            className={cn(
              "flex gap-3 max-w-[85%]",
              msg.role === 'user' ? "ml-auto flex-row-reverse" : "mr-auto"
            )}
          >
            <div className={cn(
              "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border",
              msg.role === 'user' ? "bg-zinc-800 border-zinc-700" : "bg-emerald-500/15 border-emerald-500/20"
            )}>
              {msg.role === 'user' ? <User className="w-4 h-4 text-zinc-400" /> : <Bird className="w-4 h-4 text-emerald-400" />}
            </div>
            
            <div className="space-y-1 overflow-hidden">
              <div className={cn(
                "p-3.5 rounded-2xl text-sm leading-relaxed",
                msg.role === 'user' ? "bg-zinc-800 text-white rounded-tr-none" : "bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-tl-none h-fit"
              )}>
                <div className="prose prose-invert prose-sm max-w-none prose-p:leading-relaxed prose-bullet:my-1">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {msg.content}
                  </ReactMarkdown>
                </div>
                
                {msg.imageUrl && (
                  <div className="mt-3 rounded-xl overflow-hidden border border-zinc-800 group relative">
                    <img 
                      src={msg.imageUrl} 
                      alt="AI Analyst Graph" 
                      className="w-full h-auto object-cover cursor-zoom-in transition-transform group-hover:scale-105"
                      onClick={() => setZoomedImage(msg.imageUrl!)}
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}
              </div>

              {/* Custom interactive dashboard card inside conversation bubble */}
              {msg.stockData && (
                <div className="w-full max-w-md">
                  <StockCard 
                    data={msg.stockData} 
                    realTimeQuotes={realTimeQuotes}
                    watchlistSymbols={watchlistSymbols}
                    onTrade={onTrade}
                    onSelectSymbol={onSelectSymbol}
                    onAddToWatchlist={onAddToWatchlist}
                  />
                </div>
              )}

              {/* Side-by-side Interactive Comparative card */}
              {msg.compareData && (
                <div className="w-full max-w-md">
                  <CompareCard data={msg.compareData} onTrade={onTrade} />
                </div>
              )}
            </div>
          </motion.div>
        ))}
        
        {isLoading && (
          <div className="flex gap-3 mr-auto">
            <div className="w-8 h-8 bg-emerald-500/10 border border-emerald-500/25 rounded-lg flex items-center justify-center shrink-0">
              <Bird className="w-4 h-4 text-emerald-500 animate-bounce" />
            </div>
            <div className="bg-zinc-900 border border-zinc-800 p-3.5 rounded-2xl rounded-tl-none flex items-center gap-1.5 shadow-lg">
              <span className="text-xs text-zinc-400 font-medium">Analyzing stock charts</span>
              <Loader2 className="w-3.5 h-3.5 text-emerald-500 animate-spin" />
            </div>
          </div>
        )}

        {lastErrorWasRateLimit && onOpenKeySelector && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center gap-3 p-4 bg-amber-500/5 border border-amber-500/20 rounded-2xl"
          >
            <p className="text-xs text-amber-500 text-center font-medium">
              The shared AI quota is exhausted. Use your own API key for unlimited access.
            </p>
            <button 
              onClick={onOpenKeySelector}
              className="px-4 py-2 bg-amber-500 text-black text-xs font-bold rounded-lg hover:bg-amber-400 transition-all shadow-lg shadow-amber-500/20"
            >
              Select API Key
            </button>
          </motion.div>
        )}
      </div>

      {/* Suggested prompts row */}
      <div className="px-4 py-2 bg-zinc-900/50 border-t border-zinc-800 overflow-x-auto flex gap-2 scrollbar-none select-none">
        {suggestionChips.map((chip, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(chip.query)}
            disabled={isLoading}
            className="shrink-0 bg-zinc-900/90 border border-zinc-800/80 hover:bg-zinc-800/95 text-zinc-400 hover:text-white text-[11px] py-1.5 px-3 rounded-full transition-all active:scale-95 disabled:opacity-50 disabled:hover:bg-zinc-900 cursor-pointer"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Input container */}
      <div className="p-4 bg-zinc-900/80 border-t border-zinc-800">
        <form 
          onSubmit={(e) => { e.preventDefault(); handleSend(); }}
          className="relative"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about RELIANCE, TCS, INFY..."
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl py-3 pl-4 pr-12 text-sm text-white focus:outline-none focus:border-emerald-500/50 transition-all"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-emerald-500 hover:bg-emerald-500/10 rounded-lg transition-all disabled:opacity-50 disabled:hover:bg-transparent cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Image Zoom Modal */}
      <AnimatePresence>
        {zoomedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 md:p-12"
            onClick={() => setZoomedImage(null)}
          >
            <button 
              className="absolute top-6 right-6 p-2 bg-zinc-800 rounded-full text-white hover:bg-zinc-700 transition-colors"
              onClick={() => setZoomedImage(null)}
            >
              <X className="w-6 h-6" />
            </button>
            <motion.img
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              src={zoomedImage}
              alt="Zoomed AI content"
              className="max-w-full max-h-full rounded-2xl shadow-2xl object-contain"
              referrerPolicy="no-referrer"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
