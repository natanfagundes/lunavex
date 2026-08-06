import { useCallback, useEffect, useState } from 'react';

interface Options {
  initial: number;
  min: number;
  max: number;
  direction: 'horizontal' | 'vertical';
  invert?: boolean;
}

export function useResizable({ initial, min, max, direction, invert = false }: Options) {
  const [size, setSize] = useState(initial);
  const [dragging, setDragging] = useState(false);

  const onPointerDown = useCallback((event: React.PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const move = (event: PointerEvent): void => {
      const viewport = direction === 'horizontal' ? window.innerWidth : window.innerHeight;
      const coordinate = direction === 'horizontal' ? event.clientX : event.clientY;
      const next = invert ? viewport - coordinate : coordinate;
      setSize(Math.max(min, Math.min(max, next)));
    };
    const up = (): void => setDragging(false);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [direction, dragging, invert, max, min]);

  return { size, onPointerDown, dragging };
}
