import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Zap, 
  TrendingUp, 
  TrendingDown, 
  AlertCircle, 
  CheckCircle2,
  Loader2,
  ArrowRightLeft,
  Info,
  Check,
  AlertTriangle,
  Layers,
  Terminal,
  Activity,
  Download,
  Copy,
  Clock,
  ChevronRight,
  RefreshCw,
  Wallet
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { portfolioService, calculateFee } from '../services/portfolioService';
import { Card } from './Card';
import { Sparkles } from 'lucide-react';

interface SelectedStockItem {
  symbol: string;
  price: number;
  name: string;
  changePercent?: number;
}

interface BulkOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedStocks: SelectedStockItem[];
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

interface ExecutionStatus {
  symbol: string;
  status: 'idle' | 'executing' | 'completed' | 'failed';
  error?: string;
  filledPrice?: number;
  quantity?: number;
  orderId?: string;
  executionTime?: string;
}

interface TerminalLog {
  id: string;
  timestamp: string;
  symbol?: string;
  message: string;
  type: 'info' | 'success' | 'warn' | 'error';
}

export const BulkOrderModal: React.FC<BulkOrderModalProps> = ({ 
  isOpen, 
  onClose, 
  selectedStocks, 
  onSuccess,
  tradingMode = 'paper',
  isBrokerAuthorized = false,
  onAddBrokerLog,
  clientCode = '',
  walletBalance,
  onUpdateBalance,
  brokerCredentials
}) => {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [globalQty, setGlobalQty] = useState<number>(10);
  const [tradeType, setTradeType] = useState<'BUY' | 'SELL'>('BUY');
  const [executionState, setExecutionState] = useState<'idle' | 'pending' | 'success' | 'failed'>('idle');
  const [statuses, setStatuses] = useState<Record<string, ExecutionStatus>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [executionLogs, setExecutionLogs] = useState<TerminalLog[]>([]);
  const [copiedLogId, setCopiedLogId] = useState<boolean>(false);
  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Initialize individual quantities when selected stocks change
  useEffect(() => {
    const freshQuantities: Record<string, number> = {};
    selectedStocks.forEach(s => {
      freshQuantities[s.symbol] = quantities[s.symbol] || 10; // Default to 10 shares
    });
    setQuantities(freshQuantities);
  }, [selectedStocks]);

  // Handle auto-scrolling terminal logs to the bottom
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [executionLogs]);

  if (!isOpen) return null;

  // Handle individual stock quantity changes
  const handleQtyChange = (symbol: string, val: number) => {
    const cleanVal = Math.max(1, val);
    setQuantities(prev => ({ ...prev, [symbol]: cleanVal }));
  };

  // Apply a common global quantity to all items
  const applyGlobalQty = (qty: number) => {
    const updated: Record<string, number> = {};
    selectedStocks.forEach(s => {
      updated[s.symbol] = qty;
    });
    setQuantities(updated);
    setGlobalQty(qty);
  };

  // Calculations
  const calculatedItems = selectedStocks.map(stock => {
    const qty = quantities[stock.symbol] || 10;
    const itemTotal = qty * stock.price;
    const itemFee = calculateFee(itemTotal);
    return {
      ...stock,
      quantity: qty,
      total: itemTotal,
      fee: itemFee,
      required: itemTotal + itemFee
    };
  });

  const grandTotal = calculatedItems.reduce((acc, item) => acc + item.total, 0);
  const totalFees = calculatedItems.reduce((acc, item) => acc + item.fee, 0);
  const overallRequiredFunds = grandTotal + totalFees;

  const hasInsufficientFunds = tradeType === 'BUY' && walletBalance !== undefined && walletBalance < overallRequiredFunds;

  // Real-time status calculations
  const totalCount = calculatedItems.length;
  const completedCount = Object.values(statuses).filter(s => s.status === 'completed').length;
  const failedCount = Object.values(statuses).filter(s => s.status === 'failed').length;
  const processedCount = completedCount + failedCount;
  const progressPercent = totalCount > 0 ? Math.round((processedCount / totalCount) * 100) : 0;

  // Add customized logs to our terminal feed
  const logToTerminal = (message: string, type: 'info' | 'success' | 'warn' | 'error', symbol?: string) => {
    const time = new Date().toLocaleTimeString(undefined, { hour12: false });
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    setExecutionLogs(prev => [...prev, { id, timestamp: time, symbol, message, type }]);
  };

  // Copy logs summary to clip board for audit reasons
  const handleCopyLogs = () => {
    const text = executionLogs.map(log => `[${log.timestamp}] [${log.type.toUpperCase()}] ${log.symbol ? `${log.symbol}: ` : ''}${log.message}`).join('\n');
    navigator.clipboard.writeText(text);
    setCopiedLogId(true);
    setTimeout(() => setCopiedLogId(false), 2000);
  };

  // Execute trades sequentially
  const handleBulkExecute = async () => {
    if (calculatedItems.length === 0) return;
    
    if (hasInsufficientFunds) {
      setErrorMsg(`Required Margin (₹${overallRequiredFunds.toFixed(2)}) exceeds your available brokerage ledger limit.`);
      return;
    }

    setExecutionState('pending');
    setErrorMsg(null);
    setExecutionLogs([]); // Clear stale logs

    // Initial status block setup
    const initialStatuses: Record<string, ExecutionStatus> = {};
    selectedStocks.forEach(s => {
      initialStatuses[s.symbol] = { 
        symbol: s.symbol, 
        status: 'idle',
        quantity: quantities[s.symbol] || 10
      };
    });
    setStatuses(initialStatuses);

    logToTerminal(`INITIATED: Spawning block order session. Trade type: ${tradeType}. Mode: ${tradingMode.toUpperCase()}`, 'info');
    logToTerminal(`FUNDS CHECK: Authorized margin ledger validation successful. Premium: ₹${overallRequiredFunds.toFixed(2)}`, 'info');

    let netImpact = 0;
    let anyFailure = false;

    // Loop sequentially
    for (let i = 0; i < calculatedItems.length; i++) {
      const item = calculatedItems[i];
      const timeStr = new Date().toLocaleTimeString(undefined, { hour12: false });
      
      // Update state to EXECUTING
      setStatuses(prev => ({
        ...prev,
        [item.symbol]: { 
          ...prev[item.symbol],
          status: 'executing' 
        }
      }));

      logToTerminal(`OUTBOUND Routing: Porting socket proxy for ${item.symbol} security on gateway...`, 'info', item.symbol);

      // Natural delay representing exchange hops and real-time network handshake
      await new Promise(resolve => setTimeout(resolve, 950));

      try {
        const orderIdSim = `OM-${Math.floor(100000 + Math.random() * 900000)}`;
        if (tradingMode === 'live') {
          if (!isBrokerAuthorized || !brokerCredentials?.sessionToken) {
            throw new Error('Active Broker connection session expired or unauthenticated.');
          }

          if (onAddBrokerLog) {
            onAddBrokerLog(`[${timeStr}] [BULK] Routing LIVE trade for ${item.symbol} via SmartAPI...`);
          }

          // Exchange Token Lookup
          let symbolToken = "3045"; // SBIN
          const sym = item.symbol.toUpperCase();
          if (sym.includes("RELIANCE")) symbolToken = "2885";
          else if (sym.includes("TCS")) symbolToken = "11536";
          else if (sym.includes("INFY")) symbolToken = "1594";
          else if (sym.includes("HDFC")) symbolToken = "1333";
          else if (sym.includes("ICICI")) symbolToken = "1860";
          else if (sym.includes("ITC")) symbolToken = "1660";
          else if (sym.includes("SBIN")) symbolToken = "3045";

          const orderDetails = {
            tradingsymbol: item.symbol.endsWith(".NS") || item.symbol.endsWith(".BO") ? item.symbol : `${item.symbol}-EQ`,
            symboltoken: symbolToken,
            transactiontype: tradeType,
            exchange: item.symbol.endsWith(".BO") ? "BSE" : "NSE",
            ordertype: "MARKET",
            producttype: "DELIVERY",
            price: "0",
            quantity: item.quantity.toString()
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
            throw new Error(errBody.error || "Execution rejected by Exchange firewall.");
          }

          const resData = await response.json();
          if (resData.status !== true && resData.message !== "SUCCESS") {
            throw new Error(resData.message || "Broker system denied order validation rules.");
          }

          const liveOrderId = resData.data?.orderid || resData.orderId || orderIdSim;
          
          if (onAddBrokerLog) {
            onAddBrokerLog(`[${timeStr}] [BULK OK] Accepted for ${item.symbol}. ID: ${liveOrderId}`);
          }

          await portfolioService.placeOrder(item.symbol, tradeType, item.quantity, item.price, ['Bulk', 'LIVE API']);
          
          logToTerminal(`ORDER FILLED: SmartAPI order processed at price ₹${item.price.toFixed(2)}. Ref ID: ${liveOrderId}`, 'success', item.symbol);
          
          setStatuses(prev => ({
            ...prev,
            [item.symbol]: {
              symbol: item.symbol,
              status: 'completed',
              filledPrice: item.price,
              quantity: item.quantity,
              orderId: liveOrderId,
              executionTime: timeStr
            }
          }));

        } else {
          // Paper trading execution simulation
          await portfolioService.placeOrder(item.symbol, tradeType, item.quantity, item.price, ['Bulk', 'Sandbox']);
          logToTerminal(`ORDER FILLED: Simulated order matched at price ₹${item.price.toFixed(2)}. Ref ID: ${orderIdSim}`, 'success', item.symbol);
          
          setStatuses(prev => ({
            ...prev,
            [item.symbol]: {
              symbol: item.symbol,
              status: 'completed',
              filledPrice: item.price,
              quantity: item.quantity,
              orderId: orderIdSim,
              executionTime: timeStr
            }
          }));
        }

        // Profit & Loss and cost accumulation on wallet
        const individualNet = tradeType === 'BUY' ? -item.required : (item.total - item.fee);
        netImpact += individualNet;

      } catch (err: any) {
        console.error(`Bulk Order failed for ${item.symbol}:`, err);
        anyFailure = true;
        logToTerminal(`ORDER REJECTED: ${err.message || 'Validation error'}`, 'error', item.symbol);
        
        setStatuses(prev => ({
          ...prev,
          [item.symbol]: {
            symbol: item.symbol,
            status: 'failed',
            error: err.message || "Exchange Timeout",
            quantity: item.quantity,
            executionTime: timeStr
          }
        }));
      }
    }

    // Refresh wallet if bounds are valid
    if (walletBalance !== undefined && onUpdateBalance && netImpact !== 0) {
      onUpdateBalance(walletBalance + netImpact);
    }

    if (anyFailure) {
      setExecutionState('failed');
      logToTerminal(`SESSION ALARM: Bulk trade deck finalized with structural anomalies. Reject rate: ${Math.round((failedCount / totalCount) * 100)}%`, 'warn');
    } else {
      setExecutionState('success');
      logToTerminal(`SESSION COMPLETED: All blocks parsed with zero errors. Active ledger synchronized.`, 'success');
    }
  };

  const handleFinishSession = () => {
    onSuccess();
    onClose();
    // Reset states
    setExecutionState('idle');
    setStatuses({});
    setExecutionLogs([]);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/95 backdrop-blur-md">
      <motion.div
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        className="w-full max-w-4xl"
      >
        <Card className={`bg-zinc-950 border border-zinc-800 shadow-2xl rounded-3xl overflow-hidden transition-all duration-300 filter ${
          executionState === 'pending'
            ? 'drop-shadow-[0_0_20px_rgba(129,140,248,0.15)] border-indigo-500/20'
            : executionState === 'success'
              ? 'drop-shadow-[0_0_20px_rgba(16,185,129,0.15)] border-emerald-500/20'
              : executionState === 'failed'
                ? 'drop-shadow-[0_0_20px_rgba(239,68,68,0.15)] border-rose-500/20'
                : tradeType === 'BUY' 
                  ? 'drop-shadow-[0_0_15px_rgba(16,185,129,0.08)]' 
                  : 'drop-shadow-[0_0_15px_rgba(239,68,68,0.08)]'
        }`}>
          
          {/* Header Bar */}
          <div className="p-6 border-b border-zinc-900 bg-zinc-950/60 flex items-center justify-between relative">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center border shadow-lg transition-colors duration-300 ${
                executionState === 'pending'
                  ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-450 animate-pulse'
                  : executionState === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : executionState === 'failed'
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                      : tradeType === 'BUY' 
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' 
                        : 'bg-red-500/10 border-red-500/20 text-red-500'
              }`}>
                {executionState === 'pending' ? (
                  <Activity className="w-5.5 h-5.5" />
                ) : executionState === 'success' ? (
                  <CheckCircle2 className="w-5.5 h-5.5" />
                ) : executionState === 'failed' ? (
                  <AlertTriangle className="w-5.5 h-5.5" />
                ) : tradeType === 'BUY' ? (
                  <TrendingUp className="w-5.5 h-5.5" />
                ) : (
                  <TrendingDown className="w-5.5 h-5.5" />
                )}
              </div>
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-display italic font-black text-white leading-none">
                    {executionState === 'idle' ? "BULK ORDER DECK" : "REAL-TIME BLOCK TRACKER"}
                  </h3>
                  <span className={`text-[8.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    tradingMode === 'live' 
                      ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                      : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                  }`}>
                    {tradingMode.toUpperCase()} EXCHANGE
                  </span>
                </div>
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-1">
                  {executionState === 'idle' 
                    ? `Configure block trades • ${selectedStocks.length} Assets selected for simultaneous execution` 
                    : `Active WebSocket Bridge Session ID: TRX-BL-${selectedStocks.length}`}
                </p>
              </div>
            </div>
            
            <button 
              disabled={executionState === 'pending'}
              onClick={onClose}
              className="p-2.5 hover:bg-zinc-900 border border-zinc-900 hover:border-zinc-800 text-zinc-500 hover:text-zinc-300 rounded-xl transition-all disabled:opacity-20 disabled:cursor-not-allowed"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Core Interactive Desk */}
          <AnimatePresence mode="wait">
            {executionState === 'idle' ? (
              <motion.div 
                key="config-view"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="p-6 flex flex-col gap-6"
              >
                {/* Configuration Panel Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* 1. Transaction Type Toggle */}
                  <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-4 flex flex-col justify-center">
                    <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-2.5 text-left">Order Execution Side</p>
                    <div className="grid grid-cols-2 gap-2 bg-black/60 p-1 rounded-xl">
                      <button
                        onClick={() => setTradeType('BUY')}
                        className={`py-2 rounded-lg text-xs font-bold uppercase transition-all tracking-wider flex items-center justify-center gap-1.5 ${
                          tradeType === 'BUY' 
                            ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/25' 
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <TrendingUp className="w-3.5 h-3.5" /> Buy Basket
                      </button>
                      <button
                        onClick={() => setTradeType('SELL')}
                        className={`py-2 rounded-lg text-xs font-bold uppercase transition-all tracking-wider flex items-center justify-center gap-1.5 ${
                          tradeType === 'SELL' 
                            ? 'bg-red-500 text-white shadow-lg shadow-red-500/25' 
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <TrendingDown className="w-3.5 h-3.5" /> Sell Basket
                      </button>
                    </div>
                  </div>

                  {/* 2. Global Share Quantity Override */}
                  <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-2 text-left">Set Shared Quantity For All</p>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        value={globalQty}
                        onChange={(e) => applyGlobalQty(parseInt(e.target.value) || 1)}
                        className="flex-1 bg-black/80 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-black text-white text-center focus:outline-none focus:border-indigo-500/50"
                      />
                      <div className="flex gap-1">
                        {[5, 25, 100].map(val => (
                          <button
                            key={val}
                            onClick={() => applyGlobalQty(val)}
                            className="px-2.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-[10px] font-black tracking-tighter transition-colors"
                          >
                            +{val}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Selected Securities Matrix */}
                <div className="flex flex-col">
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-2 px-1">
                    <span>Selected Securities ({selectedStocks.length})</span>
                    <span>Shares / Capital Allocation</span>
                  </div>
                  
                  <div className="border border-zinc-900 bg-zinc-950/40 rounded-2xl max-h-52 overflow-y-auto divide-y divide-zinc-900 scrollbar-hide">
                    {selectedStocks.map((stock) => {
                      const qty = quantities[stock.symbol] || 10;
                      return (
                        <div key={stock.symbol} className="p-3.5 flex items-center justify-between gap-4 hover:bg-zinc-900/20 transition-all">
                          <div className="flex items-center gap-3 text-left">
                            <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center font-black text-[10px] text-white">
                              {stock.symbol.slice(0, 3)}
                            </div>
                            <div>
                              <span className="text-xs font-bold text-white block">{stock.symbol}</span>
                              <span className="text-[10px] text-zinc-500 font-medium">₹{stock.price.toFixed(2)}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-[10px] text-zinc-500 font-semibold text-right">
                              ₹{(qty * stock.price).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </span>
                            <input
                              type="number"
                              min={1}
                              value={qty}
                              onChange={(e) => handleQtyChange(stock.symbol, parseInt(e.target.value) || 1)}
                              className="w-20 bg-black/60 border border-zinc-800 rounded-lg py-1 px-2 text-center text-xs text-zinc-200 focus:outline-none focus:border-indigo-500/40"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Ledger Margin & Accounting Card */}
                <div className="bg-black/40 border border-zinc-900 rounded-2xl p-4 text-xs">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                    <div className="flex flex-col gap-1 text-left">
                      <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                        <Wallet className="w-3 h-3 text-zinc-400" /> Authorized Wallet Balance
                      </span>
                      <strong className="text-sm font-black text-zinc-200">
                        ₹{walletBalance !== undefined ? walletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : "None Connected"}
                      </strong>
                    </div>

                    <div className="flex flex-col gap-1 text-left border-l border-zinc-900 pl-4 md:border-l">
                      <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">
                        Required Transaction Margin
                      </span>
                      <strong className={`text-sm font-black ${hasInsufficientFunds ? "text-rose-500 animate-pulse" : "text-white"}`}>
                        ₹{overallRequiredFunds.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </strong>
                    </div>

                    <div className="flex flex-col gap-1 text-left border-l border-zinc-900 pl-4">
                      <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">
                        Broker Exchange Fees
                      </span>
                      <strong className="text-sm font-black text-zinc-400">
                        ₹{totalFees.toFixed(2)}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Action Row */}
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 py-3 border border-zinc-800 hover:border-zinc-700 bg-zinc-950 hover:bg-zinc-900 rounded-xl text-xs font-black text-zinc-400 hover:text-white uppercase tracking-widest transition-all"
                  >
                    Close Deck
                  </button>
                  <button
                    type="button"
                    disabled={selectedStocks.length === 0 || hasInsufficientFunds}
                    onClick={handleBulkExecute}
                    className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 transition-all ${
                      hasInsufficientFunds 
                        ? 'bg-zinc-800 border border-zinc-700 text-zinc-600 cursor-not-allowed' 
                        : tradeType === 'BUY'
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-500/10'
                          : 'bg-red-500 hover:bg-red-400 text-white shadow-red-500/10'
                    }`}
                  >
                    <Zap className="w-4 h-4 animate-bounce" />
                    Place Bulk {tradeType} ({selectedStocks.length} Stock{selectedStocks.length > 1 ? 's' : ''})
                  </button>
                </div>
              </motion.div>
            ) : (
              // Live Real-Time Interactive Monitor Deck
              <motion.div 
                key="tracker-view"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="p-6 flex flex-col gap-5 text-left"
              >
                {/* Active Dynamic Progress Card */}
                <div className="bg-zinc-900/30 border border-zinc-900/85 rounded-2xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-ping" />
                      <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">
                        Overall Handshake Transit Progress
                      </span>
                    </div>
                    <span className="text-[10px] font-black text-indigo-400 uppercase">
                      {processedCount} of {totalCount} Processed ({progressPercent}%)
                    </span>
                  </div>

                  {/* Dynamic Progress Slide */}
                  <div className="w-full bg-black/60 h-2.5 rounded-full overflow-hidden border border-zinc-900 p-0.5">
                    <motion.div 
                      className={`h-full rounded-full transition-all duration-300 ${
                        executionState === 'success' 
                          ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.3)]' 
                          : executionState === 'failed'
                            ? 'bg-rose-500'
                            : 'bg-indigo-500'
                      }`}
                      initial={{ width: 0 }}
                      animate={{ width: `${progressPercent}%` }}
                    />
                  </div>

                  {/* Numerical Widget stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-black/40 border border-zinc-900/50 rounded-xl p-3 text-center">
                    <div>
                      <span className="text-[8.5px] font-bold text-zinc-500 uppercase tracking-widest block">Total Batches</span>
                      <span className="text-sm font-black text-white font-mono">{totalCount}</span>
                    </div>
                    <div className="border-l border-zinc-900/60">
                      <span className="text-[8.5px] font-bold text-zinc-500 uppercase tracking-widest block">Filled Success</span>
                      <span className="text-sm font-black text-emerald-400 font-mono flex items-center justify-center gap-1">
                        {completedCount > 0 && <CheckCircle2 className="w-3 h-3 text-emerald-400" />} {completedCount}
                      </span>
                    </div>
                    <div className="border-l border-zinc-900/60">
                      <span className="text-[8.5px] font-bold text-zinc-500 uppercase tracking-widest block">Rejected/Failed</span>
                      <span className="text-sm font-black text-rose-500 font-mono flex items-center justify-center gap-1">
                        {failedCount > 0 && <AlertCircle className="w-3 h-3 text-rose-500" />} {failedCount}
                      </span>
                    </div>
                    <div className="border-l border-zinc-900/60 text-zinc-400">
                      <span className="text-[8.5px] font-bold text-zinc-500 uppercase tracking-widest block">Exchange Status</span>
                      <span className={`text-[10px] font-black uppercase tracking-wider block mt-1 ${
                        executionState === 'pending'
                          ? 'text-yellow-400'
                          : executionState === 'success'
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                      }`}>
                        {executionState === 'pending' ? 'IN TRANSIT' : executionState.toUpperCase()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Two-Column Broker Terminal Deck */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5.5 min-h-[320px] max-h-[380px]">
                  
                  {/* Left Column: Stocks Status Grid */}
                  <div className="lg:col-span-5 flex flex-col bg-zinc-900/25 border border-zinc-900 rounded-2xl overflow-hidden">
                    <div className="p-3 bg-black/40 border-b border-zinc-900 flex items-center justify-between">
                      <span className="text-[9.5px] font-bold text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-indigo-400" /> Block Registry
                      </span>
                      <span className="text-[8.5px] font-mono text-zinc-500 font-bold uppercase">Dynamic Response Ticker</span>
                    </div>

                    <div className="p-2 flex-1 overflow-y-auto space-y-1.5 scrollbar-hide">
                      {selectedStocks.map((stock) => {
                        const s = statuses[stock.symbol];
                        if (!s) return null;

                        return (
                          <motion.div 
                            key={stock.symbol}
                            initial={{ x: -5, opacity: 0.8 }}
                            animate={{ x: 0, opacity: 1 }}
                            className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                              s.status === 'executing'
                                ? 'bg-indigo-500/5 border-indigo-500/20 active-glow'
                                : s.status === 'completed'
                                  ? 'bg-emerald-500/5 border-emerald-900/40'
                                  : s.status === 'failed'
                                    ? 'bg-rose-500/5 border-rose-900/40'
                                    : 'bg-zinc-950/20 border-zinc-900/50 opacity-60'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className={`w-7 h-7 rounded-lg font-black text-[9px] flex items-center justify-center border ${
                                s.status === 'completed' 
                                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                                  : s.status === 'failed'
                                    ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                                    : 'bg-zinc-900 border-zinc-800 text-zinc-450'
                              }`}>
                                {stock.symbol.slice(0, 3)}
                              </div>
                              <div className="min-w-0">
                                <span className="text-xs font-bold text-white block truncate leading-none mb-1">{stock.symbol}</span>
                                <span className="text-[9px] text-zinc-500 font-semibold font-mono block">
                                  {s.quantity} Shares • ₹{(s.quantity! * stock.price).toFixed(2)}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-col items-end text-right flex-shrink-0">
                              {s.status === 'idle' && (
                                <span className="text-zinc-650 text-[9px] font-bold uppercase tracking-wider font-mono">Queued</span>
                              )}
                              {s.status === 'executing' && (
                                <span className="text-yellow-400 text-[9px] font-bold uppercase tracking-wider font-mono flex items-center gap-1 animate-pulse">
                                  <Loader2 className="w-2.5 h-2.5 animate-spin" /> Execution...
                                </span>
                              )}
                              {s.status === 'completed' && (
                                <>
                                  <span className="text-emerald-400 text-[10px] font-black uppercase tracking-wider font-mono flex items-center gap-0.5">
                                    <Check className="w-3 h-3 text-emerald-400" /> FILLED
                                  </span>
                                  <span className="text-[8px] text-zinc-500 font-mono leading-none mt-0.5">Ref: {s.orderId}</span>
                                </>
                              )}
                              {s.status === 'failed' && (
                                <>
                                  <span className="text-rose-500 text-[9px] font-bold uppercase tracking-wider font-mono flex items-center gap-0.5">
                                    🚨 DENIED
                                  </span>
                                  <span className="text-[8px] text-rose-500/70 font-mono truncate max-w-[120px] mt-0.5" title={s.error}>
                                    {s.error}
                                  </span>
                                </>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right Column: Broker WebSockets Protocol Logs */}
                  <div className="lg:col-span-7 flex flex-col bg-black border border-zinc-900 rounded-2xl overflow-hidden font-mono shadow-inner">
                    <div className="p-3 bg-zinc-950 border-b border-zinc-900 flex items-center justify-between">
                      <span className="text-[9.5px] font-bold text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                        <Terminal className="w-3.5 h-3.5 text-zinc-400" /> Gateway Logs
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={handleCopyLogs}
                          className="p-1 hover:bg-zinc-900 text-zinc-500 hover:text-zinc-300 rounded border border-zinc-900 hover:border-zinc-850 flex items-center gap-1 text-[8.5px]"
                          title="Copy Active Session Handshake Logs"
                        >
                          {copiedLogId ? (
                            <>
                              <Check className="w-2.5 h-2.5 text-emerald-400" />
                              <span className="text-emerald-400 font-bold">Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-2.5 h-2.5" />
                              <span>Copy Console</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Console View */}
                    <div className="p-3.5 flex-1 overflow-y-auto space-y-2 text-[9.5px] leading-relaxed max-h-[300px] scrollbar-hide bg-black/90">
                      {executionLogs.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-zinc-650 italic text-[10px]">
                          Awaiting gateway handshakes execution...
                        </div>
                      ) : (
                        executionLogs.map((log) => (
                          <div key={log.id} className="flex items-start gap-1.5 select-text hover:bg-zinc-900/30 py-0.5 px-1 rounded transition-colors text-left">
                            <span className="text-zinc-650 flex-shrink-0 text-[8.5px] mt-0.5">[{log.timestamp}]</span>
                            {log.symbol && (
                              <span className={`px-1 rounded text-[8.5px] leading-none py-0.5 font-bold flex-shrink-0 ${
                                log.type === 'success' 
                                  ? 'bg-emerald-500/10 text-emerald-400' 
                                  : log.type === 'error'
                                    ? 'bg-rose-500/10 text-rose-450'
                                    : 'bg-zinc-800 text-zinc-400'
                              }`}>
                                {log.symbol}
                              </span>
                            )}
                            <div className="flex-1">
                              <span className={`break-words ${
                                log.type === 'success'
                                  ? 'text-emerald-400'
                                  : log.type === 'error'
                                    ? 'text-rose-450 font-black'
                                    : log.type === 'warn'
                                      ? 'text-yellow-450'
                                      : 'text-zinc-300'
                              }`}>
                                {log.message}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={terminalEndRef} />
                    </div>
                  </div>
                </div>

                {/* Summary Execution Diagnostics Bottom Card */}
                {executionState !== 'pending' && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`p-4 border rounded-2xl text-xs flex flex-col sm:flex-row items-center justify-between gap-3 ${
                      executionState === 'success'
                        ? 'bg-emerald-950/25 border-emerald-500/30 text-emerald-400'
                        : 'bg-red-950/25 border-rose-500/30 text-rose-400'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`p-1.5 rounded-lg flex items-center justify-center ${
                        executionState === 'success' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
                      }`}>
                        {executionState === 'success' ? <CheckCircle2 className="w-5 h-5 animate-bounce" /> : <AlertTriangle className="w-5 h-5 text-rose-500" />}
                      </div>
                      <div className="text-left">
                        <strong className="font-extrabold uppercase tracking-wider block mb-0.5">
                          {executionState === 'success' ? 'All Blocks Executed Seamlessly' : 'Block Processing Anomalies Detected'}
                        </strong>
                        <p className="text-[10px] text-zinc-400">
                          {executionState === 'success' 
                            ? 'Your basket of orders has processed completely. Ledger updated securely.' 
                            : 'Certain orders failed due to risk guidelines. Consult individual status flags above.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2 w-full sm:w-auto">
                      <button
                        onClick={handleCopyLogs}
                        className="flex-1 sm:flex-none border border-zinc-800 hover:border-zinc-700 bg-zinc-950 text-white rounded-xl py-2 px-3.5 hover:bg-zinc-900 transition-colors text-[10px] uppercase font-black tracking-wider flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" /> Receipt
                      </button>
                      <button
                        onClick={handleFinishSession}
                        className={`flex-1 sm:flex-none rounded-xl py-2 px-6 text-[10px] uppercase font-black tracking-widest transition-all ${
                          executionState === 'success'
                            ? 'bg-emerald-500 text-black hover:bg-emerald-400 shadow-xl shadow-emerald-500/15'
                            : 'bg-rose-500 text-white hover:bg-rose-400 shadow-xl shadow-rose-500/15'
                        }`}
                      >
                        Finish Session
                      </button>
                    </div>
                  </motion.div>
                )}
                
              </motion.div>
            )}
          </AnimatePresence>
        </Card>
      </motion.div>
    </div>
  );
};
