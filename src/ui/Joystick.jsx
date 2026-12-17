import { useRef } from 'react';

const DEAD = 0.22; // part of the radius around the middle that does nothing
const SNAP = 0.2;  // radians: nearly straight counts as straight, so doorways are easy to hit

// Touch joystick. Calls onMove with a direction {x, y}, or null when the thumb lifts.
// The thumb may slide off the pad; the pad keeps following it until it lifts.
export function Joystick({ onMove }) {
  const knob = useRef(null);
  const thumb = useRef(null); // the finger that started on the pad; others are ignored

  const move = (e) => {
    if (e.pointerId !== thumb.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    const reach = box.width / 2;
    const dx = (e.clientX - box.left) / reach - 1;
    const dy = (e.clientY - box.top) / reach - 1;
    const far = Math.hypot(dx, dy);
    const keep = Math.min(far, 0.62) / (far || 1);
    knob.current.style.transform = `translate(${dx * keep * reach}px, ${dy * keep * reach}px)`;
    if (far < DEAD) { onMove(null); return; }
    let angle = Math.atan2(dy, dx);
    const straight = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
    if (Math.abs(angle - straight) < SNAP) angle = straight;
    onMove({ x: Math.cos(angle), y: Math.sin(angle) });
  };
  const start = (e) => {
    if (thumb.current !== null) return;
    e.preventDefault();
    thumb.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    move(e);
  };
  const end = (e) => {
    if (e.pointerId !== thumb.current) return;
    thumb.current = null;
    knob.current.style.transform = '';
    onMove(null);
  };

  return (
    <div
      className="stick"
      role="img"
      aria-label="Joystick. Drag to walk."
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="knob" ref={knob} />
    </div>
  );
}
