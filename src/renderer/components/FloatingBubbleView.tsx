import { useEffect, useRef, useState } from 'react';
import { KeyRound } from 'lucide-react';

export function FloatingBubbleView() {
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    document.title = '';
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
  }, []);

  return (
    <div
      className="flex h-full w-full items-center justify-center bg-transparent select-none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        if (!dragStateRef.current.active) {
          setHovered(false);
        }
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        dragStateRef.current = {
          active: true,
          moved: false,
          startX: e.screenX,
          startY: e.screenY,
          lastX: e.screenX,
          lastY: e.screenY,
        };
      }}
      onPointerMove={(e) => {
        const state = dragStateRef.current;
        if (!state.active) return;

        const dx = e.screenX - state.lastX;
        const dy = e.screenY - state.lastY;
        if (dx === 0 && dy === 0) return;

        if (
          !state.moved &&
          Math.hypot(e.screenX - state.startX, e.screenY - state.startY) >= 5
        ) {
          state.moved = true;
        }

        state.lastX = e.screenX;
        state.lastY = e.screenY;

        if (state.moved) {
          window.tokenDex.bubbleMoveBy(dx, dy);
        }
      }}
      onPointerUp={(e) => {
        const state = dragStateRef.current;
        if (!state.active) return;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        const wasDragged = state.moved;
        state.active = false;
        state.moved = false;
        setDragging(false);

        if (wasDragged) {
          void window.tokenDex.bubbleDragEnd();
        } else {
          void window.tokenDex.toggleQuickPopup();
        }
      }}
      onPointerCancel={() => {
        const state = dragStateRef.current;
        const wasDragged = state.moved;
        state.active = false;
        state.moved = false;
        setDragging(false);
        setHovered(false);
        if (wasDragged) {
          void window.tokenDex.bubbleDragEnd();
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        window.tokenDex.bubbleShowContextMenu();
      }}
    >
      <div
        className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#60a5fa]/40 bg-[#191a1f]/95 text-[#60a5fa] shadow-lg transition-all duration-150 hover:scale-105 hover:border-[#2f81f7] hover:bg-[#2f81f7] hover:text-white active:scale-95 ${
          hovered || dragging ? 'opacity-100' : 'opacity-[0.65]'
        }`}
      >
        <KeyRound className="h-4 w-4" />
      </div>
    </div>
  );
}
