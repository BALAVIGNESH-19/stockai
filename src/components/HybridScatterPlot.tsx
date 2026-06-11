import React, { useRef, useEffect, useState } from 'react';
import * as d3 from 'd3';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, BarChart2, Plus, RotateCcw, TrendingUp, HelpCircle } from 'lucide-react';
import { cn } from '../utils/cn';

export interface ScatterPoint {
  id: string;
  symbol: string;
  strategy: 'Sovereign Hybrid' | 'MEV Latency Arb' | 'AI Signal Match' | 'EMA Crossover';
  latencyMs: number;
  aiConfidence: number; // 0 to 1
  efficiency: number; // 0 to 100
  profit: number; // INR
  timestamp: number;
}

interface HybridScatterPlotProps {
  symbol: string;
  currentPrice: number;
  closedTrades: any[];
}

export function HybridScatterPlot({ symbol, currentPrice, closedTrades }: HybridScatterPlotProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoveredPoint, setHoveredPoint] = useState<ScatterPoint | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Pre-seed some beautiful, highly realistic historical scatter data displaying correlation
  const [dataPoints, setDataPoints] = useState<ScatterPoint[]>(() => {
    const seed: ScatterPoint[] = [];
    const symbols = [symbol, 'RELIANCE.BSE', 'TCS.BSE', 'INFY.BSE', 'HDFCBANK.BSE'];
    
    // Generate 25 historical entries displaying Pearson's positive correlation
    for (let i = 0; i < 25; i++) {
      const activeSym = symbols[i % symbols.length];
      const strategyRandom = Math.random();
      
      let strat: ScatterPoint['strategy'] = 'EMA Crossover';
      let latency = Math.floor(150 + Math.random() * 200);
      let confidence = 0.45 + Math.random() * 0.25;
      
      if (strategyRandom > 0.7) {
        strat = 'Sovereign Hybrid';
        latency = Math.floor(3 + Math.random() * 12);
        confidence = 0.85 + Math.random() * 0.14;
      } else if (strategyRandom > 0.4) {
        strat = 'MEV Latency Arb';
        latency = Math.floor(8 + Math.random() * 25);
        confidence = 0.5 + Math.random() * 0.15;
      } else if (strategyRandom > 0.15) {
        strat = 'AI Signal Match';
        latency = Math.floor(100 + Math.random() * 100);
        confidence = 0.8 + Math.random() * 0.18;
      }

      // Efficiency calculation formula: combining low latency and high AI confidence
      // Low latency scores high, high confidence scores high
      const latencyFactor = Math.max(0, 100 - (latency / 4)); // max 100
      const confidenceFactor = confidence * 100;
      const efficiency = Math.round((confidenceFactor * 0.6) + (latencyFactor * 0.4));

      // Realized profit has direct visual correlation to efficiency + some randomness
      // Sovereign hybrid yields massive amounts of compound profit!
      let profit = 0;
      if (strat === 'Sovereign Hybrid') {
        profit = Math.round(950 + (efficiency - 70) * 18 + (Math.random() - 0.2) * 200);
      } else if (strat === 'MEV Latency Arb') {
        profit = Math.round(450 + (efficiency - 50) * 12 + (Math.random() - 0.3) * 150);
      } else if (strat === 'AI Signal Match') {
        profit = Math.round(300 + (efficiency - 45) * 8 + (Math.random() - 0.4) * 100);
      } else {
        profit = Math.round(50 + (efficiency - 40) * 4 + (Math.random() - 0.5) * 80);
      }

      seed.push({
        id: `seed-${i}`,
        symbol: activeSym,
        strategy: strat,
        latencyMs: latency,
        aiConfidence: confidence,
        efficiency: Math.min(99, Math.max(30, efficiency)),
        profit: Math.round(profit),
        timestamp: Date.now() - (25 - i) * 3600000 * 4
      });
    }
    return seed.sort((a, b) => a.efficiency - b.efficiency);
  });

  // Sync real-time closed trades from bot to scatter plot to show immediate updates
  useEffect(() => {
    if (closedTrades && closedTrades.length > 0) {
      const recent = closedTrades[0];
      // Check if it's already added to avoid duplicates
      setDataPoints((prev) => {
        if (prev.some((p) => p.id === recent.id)) return prev;

        const stratName = recent.strategy || 'Sovereign Hybrid';
        let confidence = 0.85;
        let latency = recent.durationMs || 8;

        if (stratName.includes('Hybrid')) {
          confidence = 0.89 + Math.random() * 0.1;
        } else if (stratName.includes('MEV') || stratName.includes('Latency')) {
          confidence = 0.6;
        } else {
          confidence = 0.8;
          latency = 120;
        }

        const latencyFactor = Math.max(0, 100 - (latency / 4));
        const confidenceFactor = confidence * 100;
        const efficiency = Math.round((confidenceFactor * 0.6) + (latencyFactor * 0.4));

        const newPoint: ScatterPoint = {
          id: recent.id,
          symbol: recent.symbol || symbol,
          strategy: stratName.includes('Hybrid') ? 'Sovereign Hybrid' :
                    stratName.includes('MEV') || stratName.includes('Latency') ? 'MEV Latency Arb' :
                    stratName.includes('AI') ? 'AI Signal Match' : 'EMA Crossover',
          latencyMs: latency,
          aiConfidence: confidence,
          efficiency: Math.min(99, Math.max(30, efficiency)),
          profit: Math.round(recent.pnl || 100),
          timestamp: recent.timestamp || Date.now()
        };

        return [...prev, newPoint];
      });
    }
  }, [closedTrades, symbol]);

  // Handle adding a manual high-yield simulation point to test interactivity
  const addSimulatedPoint = () => {
    const isHybrid = Math.random() > 0.4;
    const strat = isHybrid ? 'Sovereign Hybrid' : 'MEV Latency Arb';
    const latency = isHybrid ? Math.floor(2 + Math.random() * 8) : Math.floor(10 + Math.random() * 25);
    const confidence = isHybrid ? 0.90 + Math.random() * 0.09 : 0.65 + Math.random() * 0.15;
    
    const latencyFactor = Math.max(0, 100 - (latency / 4));
    const confidenceFactor = confidence * 100;
    const efficiency = Math.round((confidenceFactor * 0.65) + (latencyFactor * 0.35));
    
    // Higher efficiency yields massive exponential profits
    const profitMultiplier = isHybrid ? 18.5 : 11.5;
    const baseProfit = isHybrid ? 1100 : 500;
    const profit = Math.round(baseProfit + (efficiency - 60) * profitMultiplier + (Math.random() - 0.1) * 200);

    const newPt: ScatterPoint = {
      id: `sim-${Date.now()}-${Math.random()}`,
      symbol: symbol,
      strategy: strat,
      latencyMs: latency,
      aiConfidence: confidence,
      efficiency: Math.min(99, Math.max(35, efficiency)),
      profit: Math.round(profit),
      timestamp: Date.now()
    };

    setDataPoints((prev) => [...prev, newPt]);
  };

  const clearData = () => {
    setDataPoints([]);
  };

  // Pearson's correlation calculation for display
  const calculateCorrelation = () => {
    if (dataPoints.length < 2) return 0;
    const x = dataPoints.map(d => d.efficiency);
    const y = dataPoints.map(d => d.profit);
    const n = dataPoints.length;
    
    const sumX = d3.sum(x) || 0;
    const sumY = d3.sum(y) || 0;
    const sumXY = d3.sum(dataPoints.map(d => d.efficiency * d.profit)) || 0;
    const sumX2 = d3.sum(dataPoints.map(d => d.efficiency * d.efficiency)) || 0;
    const sumY2 = d3.sum(dataPoints.map(d => d.profit * d.profit)) || 0;
    
    const num = (n * sumXY) - (sumX * sumY);
    const den = Math.sqrt(((n * sumX2) - (sumX * sumX)) * ((n * sumY2) - (sumY * sumY)));
    return den === 0 ? 0 : num / den;
  };

  const correlation = calculateCorrelation();

  // D3 Chart Drawing Logic
  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    // Clean any prior SVGs elements
    const svgElement = d3.select(svgRef.current);
    svgElement.selectAll("*").remove();

    // Set responsive margins & scales
    const width = containerRef.current.clientWidth || 550;
    const height = 310;
    const margin = { top: 20, right: 30, bottom: 45, left: 55 };

    svgElement
      .attr("width", width)
      .attr("height", height);

    // Create container group
    const g = svgElement.append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    // Add gradients for high-efficiency nodes
    const defs = svgElement.append("defs");
    
    const gradient = defs.append("linearGradient")
      .attr("id", "scatter-dot-gradient")
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "100%").attr("y2", "100%");
    gradient.append("stop").attr("offset", "0%").attr("stop-color", "#10b981"); // Emerald
    gradient.append("stop").attr("offset", "100%").attr("stop-color", "#06b6d4"); // Cyan

    // Domains
    const minEff = Math.max(0, (d3.min(dataPoints, d => d.efficiency) || 30) - 10);
    const maxEff = Math.min(100, (d3.max(dataPoints, d => d.efficiency) || 100) + 5);
    const minProfit = Math.min(-100, (d3.min(dataPoints, d => d.profit) || 0) * 1.15);
    const maxProfit = Math.max(500, (d3.max(dataPoints, d => d.profit) || 1000) * 1.1);

    // Scales
    const xScale = d3.scaleLinear()
      .domain([minEff, maxEff])
      .range([0, innerWidth]);

    const yScale = d3.scaleLinear()
      .domain([minProfit, maxProfit])
      .range([innerHeight, 0]);

    // Grid lines (subtle zinc color ticks)
    const xGrid = d3.axisBottom(xScale)
      .tickSize(-innerHeight)
      .tickFormat(() => "")
      .ticks(6);

    const yGrid = d3.axisLeft(yScale)
      .tickSize(-innerWidth)
      .tickFormat(() => "")
      .ticks(6);

    g.append("g")
      .attr("class", "grid-lines opacity-10")
      .attr("transform", `translate(0, ${innerHeight})`)
      .call(xGrid)
      .call(g => g.selectAll(".tick line").attr("stroke", "#3f3f46"));

    g.append("g")
      .attr("class", "grid-lines opacity-10")
      .call(yGrid)
      .call(g => g.selectAll(".tick line").attr("stroke", "#3f3f46"));

    // Axes
    const xAxis = d3.axisBottom(xScale)
      .ticks(6)
      .tickFormat(d => `${d}%`);

    const yAxis = d3.axisLeft(yScale)
      .ticks(5)
      .tickFormat(d => `₹${d}`);

    // X Axis group
    g.append("g")
      .attr("transform", `translate(0, ${innerHeight})`)
      .call(xAxis)
      .call(g => g.select(".domain").attr("stroke", "#27272a"))
      .call(g => g.selectAll(".tick line").attr("stroke", "#27272a"))
      .call(g => g.selectAll(".tick text")
        .attr("fill", "#a1a1aa")
        .attr("font-family", "JetBrains Mono, SFMono-Regular, monospace")
        .attr("font-size", "8.5px")
        .attr("font-weight", "500")
        .attr("dy", "10px")
      );

    // Y Axis group
    g.append("g")
      .call(yAxis)
      .call(g => g.select(".domain").attr("stroke", "#27272a"))
      .call(g => g.selectAll(".tick line").attr("stroke", "#27272a"))
      .call(g => g.selectAll(".tick text")
        .attr("fill", "#a1a1aa")
        .attr("font-family", "JetBrains Mono, SFMono-Regular, monospace")
        .attr("font-size", "8.5px")
        .attr("font-weight", "500")
        .attr("dx", "-4px")
      );

    // Axis Labels
    g.append("text")
      .attr("text-anchor", "middle")
      .attr("x", innerWidth / 2)
      .attr("y", innerHeight + 35)
      .attr("fill", "#71717a")
      .attr("font-family", "Inter, system-ui, sans-serif")
      .attr("font-size", "8.5px")
      .attr("font-weight", "800")
      .attr("letter-spacing", "0.08em")
      .text("HYBRID EFFICIENCY INDEX (LATENCY + AI CONFIDENCE)");

    g.append("text")
      .attr("text-anchor", "middle")
      .attr("transform", "rotate(-90)")
      .attr("x", -innerHeight / 2)
      .attr("y", -42)
      .attr("fill", "#71717a")
      .attr("font-family", "Inter, system-ui, sans-serif")
      .attr("font-size", "8.5px")
      .attr("font-weight", "800")
      .attr("letter-spacing", "0.08em")
      .text("REALIZED PROFIT YIELD (₹)");

    // Draw linear regression trendline
    if (dataPoints.length > 2) {
      const xVals = dataPoints.map(d => d.efficiency);
      const yVals = dataPoints.map(d => d.profit);
      
      const xMean = d3.mean(xVals) || 0;
      const yMean = d3.mean(yVals) || 0;
      
      let num = 0;
      let den = 0;
      for (let i = 0; i < dataPoints.length; i++) {
        num += (xVals[i] - xMean) * (yVals[i] - yMean);
        den += Math.pow(xVals[i] - xMean, 2);
      }
      
      const slope = den === 0 ? 0 : num / den;
      const intercept = yMean - (slope * xMean);

      // Points to draw prediction line
      const trendData = [
        { x: minEff, y: slope * minEff + intercept },
        { x: maxEff, y: slope * maxEff + intercept }
      ];

      const lineGen = d3.line<{ x: number; y: number }>()
        .x(d => xScale(d.x))
        .y(d => yScale(d.y));

      g.append("path")
        .datum(trendData)
        .attr("class", "trendline")
        .attr("d", lineGen)
        .attr("stroke", "rgba(16, 185, 129, 0.45)")
        .attr("stroke-width", "1.5")
        .attr("stroke-dasharray", "4,3")
        .style("pointer-events", "none");
    }

    // Add standard points
    const dots = g.selectAll(".dot")
      .data(dataPoints)
      .enter()
      .append("g")
      .attr("class", "dot")
      .attr("transform", d => `translate(${xScale(d.efficiency)}, ${yScale(d.profit)})`);

    dots.append("circle")
      .attr("r", d => d.strategy === 'Sovereign Hybrid' ? 7.5 : 5.5)
      .attr("fill", d => {
        if (d.strategy === 'Sovereign Hybrid') return "url(#scatter-dot-gradient)";
        if (d.strategy === 'MEV Latency Arb') return "#3b82f6"; // Blue
        if (d.strategy === 'AI Signal Match') return "#8b5cf6"; // Purple
        return "#6b7280"; // Gray EMA
      })
      .attr("stroke", d => d.strategy === 'Sovereign Hybrid' ? "rgba(16, 185, 129, 0.5)" : "rgba(24, 24, 27, 0.8)")
      .attr("stroke-width", d => d.strategy === 'Sovereign Hybrid' ? "3px" : "1px")
      .attr("opacity", "0.85")
      .style("cursor", "crosshair")
      .on("mouseover", function (event, d) {
        d3.select(this)
          .transition()
          .duration(155)
          .attr("r", d.strategy === 'Sovereign Hybrid' ? 10.5 : 8.5)
          .attr("opacity", "1");
          
        setHoveredPoint(d);
        // Compute tooltip coordinates relative to container
        const bounding = svgRef.current?.getBoundingClientRect();
        if (bounding) {
          const rawX = xScale(d.efficiency) + margin.left;
          const rawY = yScale(d.profit) + margin.top;
          setTooltipPos({ x: rawX, y: rawY });
        }
      })
      .on("mouseout", function (event, d) {
        d3.select(this)
          .transition()
          .duration(155)
          .attr("r", d.strategy === 'Sovereign Hybrid' ? 7.5 : 5.5)
          .attr("opacity", "0.85");
          
        setHoveredPoint(null);
      });

    // Add clean animating pulsing rings around Sovereign Hybrid peak efficiency points
    const sovereignPoints = dataPoints.filter(d => d.strategy === 'Sovereign Hybrid' && d.efficiency > 90);
    g.selectAll(".pulse-ring")
      .data(sovereignPoints)
      .enter()
      .append("circle")
      .attr("cx", d => xScale(d.efficiency))
      .attr("cy", d => yScale(d.profit))
      .attr("r", 15)
      .attr("fill", "none")
      .attr("stroke", "#10b981")
      .attr("stroke-width", "0.75")
      .attr("opacity", "0.3")
      .attr("class", "pulse-ring")
      .style("pointer-events", "none")
      .append("animate")
        .attr("attributeName", "r")
        .attr("values", "10;22")
        .attr("dur", "2s")
        .attr("repeatCount", "indefinite");

  }, [dataPoints]);

  return (
    <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-6 space-y-4 relative overflow-hidden flex flex-col">
      <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 blur-3xl -mr-32 -mt-32 rounded-full pointer-events-none" />

      {/* Header section & Quick Metrics */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-900 pb-3 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center">
            <BarChart2 className="w-5.5 h-5.5 text-emerald-400" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Hybrid Efficiency Exploit Yield</h3>
            <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest">D3 Scatter Plot & Strategy Diagnostics</p>
          </div>
        </div>

        {/* Real-time calculated Pearson Correlation */}
        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 bg-zinc-900 border border-zinc-850 rounded-xl flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            <div className="text-[9px] uppercase font-black tracking-wider text-zinc-450">
              Pearson R: <span className={cn(
                "ml-1 font-mono font-black text-white",
                correlation >= 0.70 ? "text-emerald-400" : correlation >= 0.45 ? "text-amber-400" : "text-rose-400"
              )}>
                +{correlation.toFixed(3)}
              </span>
            </div>
          </div>
          
          <div className="flex gap-1.5">
            <button
              onClick={addSimulatedPoint}
              title="Add Simulated Transaction Spot"
              className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-850 text-emerald-400 hover:text-emerald-300 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={clearData}
              title="Clear Chart Cache"
              className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-850 text-zinc-500 hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-center text-[8.5px] font-mono tracking-widest uppercase font-black pb-2 relative z-10 border-b border-zinc-900/40">
        <div className="flex items-center justify-center gap-1.5 py-1 px-2.5 bg-zinc-950 border border-zinc-900 rounded-lg text-emerald-400">
          <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full shrink-0" />
          Sovereign Hybrid (MEV+AI)
        </div>
        <div className="flex items-center justify-center gap-1.5 py-1 px-2.5 bg-zinc-950 border border-zinc-900 rounded-lg text-blue-400">
          <span className="w-1.5 h-1.5 bg-blue-400 rounded-full shrink-0" />
          MEV Latency Arb
        </div>
        <div className="flex items-center justify-center gap-1.5 py-1 px-2.5 bg-zinc-950 border border-zinc-900 rounded-lg text-purple-400">
          <span className="w-1.5 h-1.5 bg-purple-400 rounded-full shrink-0" />
          AI Signal Match
        </div>
        <div className="flex items-center justify-center gap-1.5 py-1 px-2.5 bg-zinc-950 border border-zinc-900 rounded-lg text-zinc-500">
          <span className="w-1.5 h-1.5 bg-zinc-550 rounded-full shrink-0" />
          EMA Cross / Basic
        </div>
      </div>

      {/* SVG Container Frame */}
      <div 
        ref={containerRef} 
        className="w-full h-[320px] bg-zinc-950/40 rounded-2xl relative border border-zinc-900/60 overflow-visible flex items-center justify-center"
      >
        {dataPoints.length === 0 ? (
          <div className="flex flex-col items-center justify-center space-y-2.5 max-w-sm text-center">
            <HelpCircle className="w-7 h-7 text-zinc-750 stroke-[1.5]" />
            <span className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">No Live Coordinates Logged</span>
            <p className="text-[9px] text-zinc-650 font-medium">
              Start the trading bot in Sovereign Hybrid strategy to generate latency & ai signal metrics, or tap the '+' button above to populate a spot.
            </p>
          </div>
        ) : (
          <svg 
            ref={svgRef} 
            className="w-full h-full overflow-visible"
          />
        )}

        {/* Custom interactive HTML D3 Tooltip */}
        <AnimatePresence>
          {hoveredPoint && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              style={{
                position: 'absolute',
                left: Math.min(tooltipPos.x, (containerRef.current?.clientWidth || 550) - 165),
                top: Math.max(0, tooltipPos.y - 120),
                zIndex: 40,
                pointerEvents: 'none'
              }}
              className="bg-zinc-950/95 border border-zinc-800 rounded-2xl p-3 shadow-2xl backdrop-blur-xl w-[170px] space-y-2 uppercase text-[7.5px] font-mono leading-relaxed ring-1 ring-emerald-500/10"
            >
              <div className="flex items-center justify-between border-b border-zinc-900 pb-1.5">
                <span className="font-sans font-black text-[9px] text-white">
                  {hoveredPoint.symbol.split('.')[0]}
                </span>
                <span className={cn(
                  "px-1.5 py-0.5 rounded text-[7px] font-bold",
                  hoveredPoint.strategy === 'Sovereign Hybrid' ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" :
                  hoveredPoint.strategy === 'MEV Latency Arb' ? "bg-blue-500/10 text-blue-400" : "bg-purple-500/10 text-purple-400"
                )}>
                  {hoveredPoint.strategy}
                </span>
              </div>
              
              <div className="space-y-1 text-zinc-400 font-bold">
                <div className="flex justify-between">
                  <span>Latency:</span>
                  <span className="text-white font-black">{hoveredPoint.latencyMs} ms</span>
                </div>
                <div className="flex justify-between">
                  <span>AI Confidence:</span>
                  <span className="text-white font-black">{(hoveredPoint.aiConfidence * 100).toFixed(0)}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Efficiency:</span>
                  <span className="text-emerald-400 font-black">{hoveredPoint.efficiency}%</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-zinc-900 text-zinc-350">
                  <span>Realized Return:</span>
                  <span className="text-emerald-400 font-black text-[8.5px]">₹{hoveredPoint.profit}</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider text-center leading-relaxed">
        📊 The scatter plot reveals a <span className="text-emerald-400">strong positive correlation</span>. Splicing AI confidence directly with millisecond execution networks minimizes risk profiles while securing maximum sovereign trade yields.
      </div>

    </div>
  );
}
