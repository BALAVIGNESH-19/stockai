import React, { useState } from 'react';
import { 
  X, 
  Zap, 
  TrendingUp, 
  TrendingDown, 
  AlertCircle, 
  CheckCircle2,
  Loader2,
  ArrowRightLeft,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { portfolioService, calculateFee } from '../services/portfolioService';
import { Card } from './Card';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface TradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  symbol: string;
  type: 'BUY' | 'SELL';
  currentPrice: number;
  onSuccess: () => void;
  tradingMode?: 'paper' | 'live';
  isBrokerAuthorized?: boolean;
  onAddBrokerLog?: (log: string) => void;
  clientCode?: string;
  walletBalance?: number;
  onUpdateBalance?: (newBalance: number) => void;
  brokerCredentials?: {
    apiKey?: string;
    sessionToken?: string;
    clientCode?: string;
    totpSecret?: string;
    provider?: string;
    isAuthorized?: boolean;
  };
}

const PRESET_TAGS = ['Swing', 'Breakout', 'News-driven', 'Intraday', 'Long-term', 'Speculative', 'Value'];

export const TradeModal: React.FC<TradeModalProps> = ({ 
  isOpen, 
  onClose, 
  symbol, 
  type, 
  currentPrice,
  onSuccess,
  tradingMode = 'paper',
  isBrokerAuthorized = false,
  onAddBrokerLog,
  clientCode = '',
  walletBalance,
  onUpdateBalance,
  brokerCredentials
}) => {
  const [quantity, setQuantity] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');

  const totalValue = quantity * currentPrice;
  const estimatedFee = calculateFee(totalValue);

  const handleTrade = async () => {
    if (quantity <= 0) {
      setError('Quantity must be greater than 0');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const requiredFunds = totalValue + estimatedFee;
      if (type === 'BUY' && walletBalance !== undefined && walletBalance < requiredFunds) {
        throw new Error(`Insufficient Available Margin in your brokerage terminal ledger. Required: ₹${requiredFunds.toFixed(2)}, Available: ₹${walletBalance.toFixed(2)}. Please add funds via the "Add Funds" page to trade.`);
      }

      if (tradingMode === 'live') {
        if (!isBrokerAuthorized || !brokerCredentials?.sessionToken) {
          throw new Error('Broker session NOT Authenticated: Please authenticate your Client ID & Secret credentials in the Account settings tab first to secure access.');
        }

        const timestamp = () => new Date().toLocaleTimeString();
        if (onAddBrokerLog) {
          onAddBrokerLog(`[${timestamp()}] Routing Manual LIVE order trigger for ${symbol} directly via SmartAPI gateway...`);
          onAddBrokerLog(`[${timestamp()}] Signing order authority payload with active API session...`);
        }

        // Standard Indian exchange symbol and token matching
        let symbolToken = "3045"; // default SBIN-EQ
        const sym = symbol.toUpperCase();
        if (sym.includes("RELIANCE")) symbolToken = "2885";
        else if (sym.includes("TCS")) symbolToken = "11536";
        else if (sym.includes("INFY")) symbolToken = "1594";
        else if (sym.includes("HDFC")) symbolToken = "1333";
        else if (sym.includes("ICICI")) symbolToken = "1860";
        else if (sym.includes("ITC")) symbolToken = "1660";
        else if (sym.includes("SBIN")) symbolToken = "3045";

        const orderDetails = {
          tradingsymbol: symbol.endsWith(".NS") || symbol.endsWith(".BO") ? symbol : `${symbol}-EQ`,
          symboltoken: symbolToken,
          transactiontype: type,
          exchange: symbol.endsWith(".BO") ? "BSE" : "NSE",
          ordertype: "MARKET",
          producttype: "DELIVERY",
          price: "0",
          quantity: quantity.toString()
        };

        const response = await fetch("/api/broker/place-order", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            sessionToken: brokerCredentials.sessionToken,
            apiKey: brokerCredentials.apiKey,
            orderDetails
          })
        });

        if (!response.ok) {
          const errBody = await response.json();
          throw new Error(errBody.error || "Failed to trigger trade via exchange gateway gateway.");
        }

        const resData = await response.json();
        
        if (resData.status !== true && resData.message !== "SUCCESS") {
          throw new Error(resData.message || "Failed to execute order at exchange broker node.");
        }

        if (onAddBrokerLog) {
          const orderid = resData.data?.orderid || resData.orderId || `OM-${Math.floor(100000 + Math.random() * 900000)}`;
          onAddBrokerLog(`[${timestamp()}] [LIVE DISPATCHED] Order accepted by exchange. Order Id: ${orderid}`);
          onAddBrokerLog(`[${timestamp()}] Realized order successfully routed to brokerage registry.`);
        }

        const tagsToStore = [...selectedTags, 'LIVE API', 'Manual'];
        await portfolioService.placeOrder(symbol, type, quantity, currentPrice, tagsToStore);
      } else {
        await portfolioService.placeOrder(symbol, type, quantity, currentPrice, selectedTags);
      }
      
      // Update wallet balance
      if (walletBalance !== undefined && onUpdateBalance) {
        const netImpact = type === 'BUY' ? -requiredFunds : (totalValue - estimatedFee);
        onUpdateBalance(walletBalance + netImpact);
      }

      setSuccess(true);
      setTimeout(() => {
        onSuccess();
        onClose();
        setSuccess(false);
        setQuantity(1);
        setSelectedTags([]);
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'Failed to place order');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="w-full max-w-md"
      >
        <Card className={cn(
          "bg-zinc-950 border-zinc-800 overflow-hidden shadow-2xl relative",
          type === 'BUY' ? "border-emerald-500/20" : "border-rose-500/20"
        )}>
          {/* Header */}
          <div className={cn(
            "p-6 border-b border-zinc-800 flex items-center justify-between",
            type === 'BUY' ? "bg-emerald-500/5" : "bg-rose-500/5"
          )}>
            <div className="flex items-center gap-3">
              <div className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center border shadow-lg",
                type === 'BUY' ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500" : "bg-rose-500/10 border-rose-500/20 text-rose-500"
              )}>
                {type === 'BUY' ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-lg font-black text-white tracking-tighter uppercase">{type} {symbol}</h3>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Market Order</span>
                  <span className="text-zinc-700 font-mono text-[9px]">•</span>
                  {tradingMode === 'live' ? (
                    <span className="text-[8px] bg-amber-500/10 text-amber-500 font-black px-1.5 py-0.5 rounded border border-amber-500/20 uppercase tracking-widest flex items-center gap-1">
                      <span className="w-1 h-1 bg-amber-500 rounded-full animate-pulse" />
                      Live Broker ({clientCode || 'Active'})
                    </span>
                  ) : (
                    <span className="text-[8px] bg-emerald-500/10 text-emerald-400 font-black px-1.5 py-0.5 rounded border border-emerald-500/20 uppercase tracking-widest">
                      Paper Sandbox
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="p-2 hover:bg-zinc-900 rounded-xl text-zinc-500 hover:text-white transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Price Info */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-zinc-900/50 rounded-2xl border border-zinc-800">
                <div className="text-[8px] font-black text-zinc-500 uppercase tracking-widest mb-1">Price</div>
                <div className="text-xs font-black text-white">₹{currentPrice.toLocaleString()}</div>
              </div>
              <div className="p-3 bg-zinc-900/50 rounded-2xl border border-zinc-800">
                <div className="text-[8px] font-black text-zinc-500 uppercase tracking-widest mb-1">Value</div>
                <div className="text-xs font-black text-white">₹{totalValue.toLocaleString()}</div>
              </div>
              <div className="p-3 bg-zinc-900/50 rounded-2xl border border-zinc-800">
                <div className="text-[8px] font-black text-zinc-500 uppercase tracking-widest mb-1">Fee</div>
                <div className="text-xs font-black text-amber-400">₹{estimatedFee.toLocaleString()}</div>
              </div>
            </div>

            {/* Input */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest ml-1">Order Quantity</label>
              <div className="relative">
                <input 
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 0))}
                  className="w-full bg-black border-2 border-zinc-800 rounded-2xl py-4 px-6 text-xl font-black text-white focus:outline-none focus:border-emerald-500/50 transition-all text-center"
                />
                <div className="absolute left-6 top-1/2 -translate-y-1/2 text-zinc-600 font-black">#</div>
              </div>
            </div>

            {/* Premium Tags Selector */}
            <div className="space-y-3 pt-1">
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest ml-1 flex items-center justify-between">
                <span>Classify Trade Strategy</span>
                <span className="text-[8px] font-bold text-zinc-600 font-mono">Select or custom</span>
              </label>

              {/* Tag preset selection list + selected tags */}
              <div className="flex flex-wrap gap-1.5 p-2 bg-zinc-950 border border-zinc-850 rounded-2xl min-h-12 max-h-36 overflow-y-auto">
                {PRESET_TAGS.map(tag => {
                  const isSelected = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        if (isSelected) {
                          setSelectedTags(selectedTags.filter(t => t !== tag));
                        } else {
                          setSelectedTags([...selectedTags, tag]);
                        }
                      }}
                      className={cn(
                        "px-2.5 py-1 rounded-xl text-[9px] font-extrabold uppercase tracking-widest transition-all border cursor-pointer select-none",
                        isSelected 
                          ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400" 
                          : "bg-zinc-900/50 border-zinc-800 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900"
                      )}
                    >
                      {tag}
                    </button>
                  );
                })}
                {selectedTags.filter(t => !PRESET_TAGS.includes(t)).map(tag => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTags(selectedTags.filter(t => t !== tag))}
                    className="px-2.5 py-1 rounded-xl text-[9px] font-extrabold uppercase tracking-widest bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{tag}</span>
                    <span className="text-[10px] text-emerald-600 font-extrabold">×</span>
                  </button>
                ))}
                {selectedTags.length === 0 && (
                  <span className="text-[9px] text-zinc-600 font-medium px-1.5 py-1">No tags active. Click strategy options below or add custom ones.</span>
                )}
              </div>

              {/* Custom tag additions */}
              <div className="flex gap-2">
                <input 
                  type="text"
                  placeholder="Type custom tag... (e.g. Earnings, Reddit)"
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const sanitized = customTagInput.trim();
                      if (sanitized && !selectedTags.includes(sanitized)) {
                        setSelectedTags([...selectedTags, sanitized]);
                        setCustomTagInput('');
                      }
                    }
                  }}
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-[10px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700 transition-all font-semibold"
                />
                <button
                  type="button"
                  onClick={() => {
                    const sanitized = customTagInput.trim();
                    if (sanitized && !selectedTags.includes(sanitized)) {
                      setSelectedTags([...selectedTags, sanitized]);
                      setCustomTagInput('');
                    }
                  }}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer"
                >
                  Add Tag
                </button>
              </div>
            </div>

            {/* Fee Info */}
            <div className="flex items-center gap-2 p-3 bg-amber-500/5 border border-amber-500/10 rounded-xl">
              <Info className="w-4 h-4 text-amber-400 shrink-0" />
              <p className="text-[10px] text-amber-400/80 font-medium">
                Transaction fee of 0.05% (min ₹1) applies. Total cost: ₹{(totalValue + (type === 'BUY' ? estimatedFee : -estimatedFee)).toLocaleString()}
              </p>
            </div>

            {/* Error/Success Messages */}
            <AnimatePresence mode="wait">
              {error && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-500 text-[10px] font-black uppercase tracking-widest"
                >
                  <AlertCircle className="w-4 h-4" />
                  {error}
                </motion.div>
              )}
              {success && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-500 text-[10px] font-black uppercase tracking-widest"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Order Executed Successfully
                </motion.div>
              )}
            </AnimatePresence>

            {/* Action Button */}
            <button
              onClick={handleTrade}
              disabled={loading || success}
              className={cn(
                "w-full py-4 rounded-2xl text-sm font-black uppercase tracking-[0.2em] shadow-xl transition-all flex items-center justify-center gap-3",
                type === 'BUY' 
                  ? "bg-emerald-500 text-black hover:bg-emerald-400 shadow-emerald-500/20" 
                  : "bg-rose-500 text-white hover:bg-rose-400 shadow-rose-500/20",
                (loading || success) && "opacity-50 cursor-not-allowed"
              )}
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <Zap className="w-5 h-5" />
                  Confirm {type} Order
                </>
              )}
            </button>
          </div>
        </Card>
      </motion.div>
    </div>
  );
};
