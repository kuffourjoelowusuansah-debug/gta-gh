/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import { ROAD_SEGMENTS } from '../game/worldLogic';

interface InteractiveMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
}

export const InteractiveMapModal: React.FC<InteractiveMapModalProps> = ({ hud, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 640;
    const half = size / 2;
    const scale = 0.84;
    const centerWorldX = -70;
    const centerWorldZ = -20;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0c233c';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);

    const toMapX = (wx: number) => (wx - centerWorldX) * scale;
    const toMapY = (wz: number) => (wz - centerWorldZ) * scale;

    // Redrock Canyon desert (west)
    ctx.fillStyle = '#8b4d32';
    ctx.fillRect(toMapX(-400), toMapY(-340), 205 * scale, 528 * scale);

    // Pinecrest Highlands alpine forest (north)
    ctx.fillStyle = '#23422f';
    ctx.fillRect(toMapX(-250), toMapY(-380), 305 * scale, 195 * scale);

    // Solara Downtown urban grid
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(toMapX(-195), toMapY(-185), 219 * scale, 373 * scale);

    // Port Aurelia industrial shipyard (south)
    ctx.fillStyle = '#334155';
    ctx.fillRect(toMapX(-220), toMapY(188), 244 * scale, 152 * scale);

    // Golden Sands beach
    ctx.fillStyle = '#a88f63';
    ctx.fillRect(toMapX(24), toMapY(-185), 40 * scale, 373 * scale);

    // Point Aurelia lighthouse peninsula
    ctx.fillStyle = '#365540';
    ctx.fillRect(toMapX(24), toMapY(228), 114 * scale, 64 * scale);

    // Emerald Bay Island
    ctx.fillStyle = '#2d4f38';
    ctx.beginPath();
    ctx.ellipse(toMapX(172), toMapY(0), 42 * scale, 48 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Solara Marina Pier
    ctx.fillStyle = '#785838';
    ctx.fillRect(toMapX(55), toMapY(36), 51 * scale, 12 * scale);

    // Road Network
    ctx.strokeStyle = '#64748b';
    ctx.lineCap = 'round';
    for (const r of ROAD_SEGMENTS) {
      ctx.lineWidth = Math.max(2.5, r.width * scale * 0.72);
      ctx.beginPath();
      ctx.moveTo(toMapX(r.x1), toMapY(r.z1));
      ctx.lineTo(toMapX(r.x2), toMapY(r.z2));
      ctx.stroke();
    }

    // Region labels
    ctx.fillStyle = 'rgba(226, 232, 240, 0.7)';
    ctx.font = 'bold 10px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REDROCK CANYON', toMapX(-290), toMapY(-65));
    ctx.fillText('PINECREST HIGHLANDS', toMapX(-85), toMapY(-295));
    ctx.fillText('SOLARA DOWNTOWN', toMapX(-95), toMapY(20));
    ctx.fillText('EMERALD BAY', toMapX(172), toMapY(62));
    ctx.fillText('PORT AURELIA', toMapX(-85), toMapY(275));
    ctx.fillText('POINT AURELIA', toMapX(102), toMapY(308));

    // Collectibles
    ctx.fillStyle = '#10b981';
    for (const c of hud.minimap.collectibles) {
      const cx = toMapX(c.x);
      const cy = toMapY(c.z);
      ctx.beginPath();
      ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Waypoint
    if (hud.minimap.waypoint) {
      const wx = toMapX(hud.minimap.waypoint.x);
      const wy = toMapY(hud.minimap.waypoint.z);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 8);
      ctx.lineTo(wx + 8, wy);
      ctx.lineTo(wx, wy + 8);
      ctx.lineTo(wx - 8, wy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Vehicles
    for (const v of hud.minimap.vehicles) {
      if (v.destroyed) continue;
      const vx = toMapX(v.x);
      const vy = toMapY(v.z);
      ctx.fillStyle = v.isPolice ? '#38bdf8' : '#e2e8f0';
      ctx.fillRect(vx - 2.5, vy - 2.5, 5, 5);
    }

    // Player Arrow
    ctx.save();
    ctx.translate(toMapX(hud.minimap.playerX), toMapY(hud.minimap.playerZ));
    const screenAngle = Math.atan2(Math.sin(hud.minimap.heading), Math.cos(hud.minimap.heading));
    ctx.rotate(-screenAngle + Math.PI);
    ctx.fillStyle = '#fb7185';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 9);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [hud]);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a14]/85 pointer-events-auto p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Solara Coast Satellite Map"
    >
      <div className="w-full max-w-2xl p-6 rounded-2xl bg-[#0e1628] border border-white/15 shadow-2xl flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl md:text-3xl tracking-wider text-white">
              SOLARA COAST SATELLITE MAP
            </h2>
            <p className="text-xs text-slate-300">
              District: <span className="text-cyan-300 font-semibold">{hud.district}</span> · Cash: ${hud.cash.toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Map"
            className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative w-full aspect-square max-h-[500px] rounded-xl overflow-hidden border-2 border-white/20 bg-[#080d19] shadow-inner flex items-center justify-center">
          <canvas ref={canvasRef} width={640} height={640} className="w-full h-full object-cover" />
          <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded bg-[#0b1220]/90 border border-white/15 text-[11px] text-slate-200 flex items-center gap-3">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> Player</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> Objective</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" /> Collectibles</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-300">
          <span>Press <strong className="text-amber-300">M</strong> or <strong className="text-amber-300">Esc</strong> to return to gameplay</span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-md bg-rose-500 hover:bg-rose-400 text-white font-semibold cursor-pointer"
          >
            Resume Game
          </button>
        </div>
      </div>
    </div>
  );
};
